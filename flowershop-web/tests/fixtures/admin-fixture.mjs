import { Buffer } from "node:buffer";
import { inspectFixtureToken } from "./auth-fixture.mjs";

// In memory for one Playwright run. Only admin-*.spec.js files may change it.
const order = {
  orderId: "61000000-0000-4000-8000-000000000001",
  orderCode: "FS-ADMIN",
  status: 0,
  recipientName: "Người Nhận",
  recipientPhone: "0912345678",
  shippingAddressLine: "1 Lê Lợi",
  shippingWard: "Bến Nghé",
  shippingDistrict: "Quận 1",
  shippingProvince: "TP. Hồ Chí Minh",
  shippingCountryCode: "VN",
  shippingPostalCode: null,
  note: null,
  subtotal: 450000,
  shippingFee: 0,
  discountAmount: 0,
  totalAmount: 450000,
  items: [
    {
      productId: "30000000-0000-4000-8000-000000000002",
      productName: "Hoa quản trị",
      unitPrice: 450000,
      quantity: 1,
      lineTotal: 450000,
    },
  ],
  payments: [{ method: 1, status: 0 }],
  createdAt: "2026-12-20T10:08:39",
};
const customerEmail = "customer@example.test";

function handleOrders({ method, action, body, query }) {
  const [payment] = order.payments;
  if (action === "status") {
    if (body.status !== order.status + 1)
      return [409, { detail: "INVALID_ORDER_STATUS_TRANSITION" }];
    if (body.status === 4 && payment.status !== 2)
      return [409, { detail: "COD_PAYMENT_NOT_SETTLED" }];
    order.status = body.status;
    return [200, {}];
  }
  if (action === "payments") {
    payment.status = 2;
    return [200, {}];
  }
  if (method !== "GET") return [404, {}];
  if (action === "detail")
    return [200, { customerUserId: order.orderId, customerEmail, onlineReceivedAmount: 0, order }];
  const status = query.get("status");
  const items =
    status === null || Number(status) === order.status
      ? [{ ...order, customerEmail, totalQuantity: 1 }]
      : [];
  return [200, { items, totalCount: items.length, totalPages: items.length }];
}

const vouchers = [];

function handleVouchers({ method, id, action, body }) {
  const view = (voucher) => ({ voucher, status: voucher.isActive ? 2 : 0 });
  const voucher = vouchers.find(({ voucherId }) => voucherId === id);
  if (method === "POST") {
    if (vouchers.some(({ code }) => code === body.code)) {
      return [409, { detail: "VOUCHER_CODE_EXISTS" }];
    }
    const { startAt, endAt, ...terms } = body;
    const created = {
      voucherId: "62000000-0000-4000-8000-000000000001",
      ...terms,
      usedCount: 0,
      startAtUtc: startAt,
      endAtUtc: endAt,
    };
    vouchers.unshift(created);
    return [201, created];
  }
  if (!id) return [200, { items: vouchers.map(view), totalPages: vouchers.length }];
  if (!voucher) return [404, { detail: "VOUCHER_NOT_FOUND" }];
  if (method === "GET") return [200, view(voucher)];
  if (action === "status") voucher.isActive = body.isActive;
  else Object.assign(voucher, body);
  return [200, voucher];
}

const review = {
  reviewId: "63000000-0000-4000-8000-000000000001",
  orderItemId: "70000000-0000-4000-8000-000000000009",
  orderId: order.orderId,
  orderCode: order.orderCode,
  productId: order.items[0].productId,
  productName: "Hoa quản trị",
  rating: 2,
  comment: "Gọi số 0900000000 để mua rẻ hơn.",
  status: 0,
  moderationReason: null,
  createdAtUtc: "2026-12-20T10:08:39Z",
};

function handleReviews({ method, body }) {
  if (method === "PATCH") {
    Object.assign(review, body);
    return [200, review];
  }
  return [200, { items: [review], totalPages: 1 }];
}

const handlers = { orders: handleOrders, vouchers: handleVouchers, reviews: handleReviews };

// Checks the fixture token, reads the body and answers with the [status, data] of the handler.
export async function respondAsAdmin(request, response, handle) {
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const { status } = inspectFixtureToken(token, "Admin");
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  const isJson = request.headers["content-type"] === "application/json";
  const [code, data] =
    status === 200 ? (handle(isJson ? JSON.parse(text) : text) ?? [404, {}]) : [status, {}];
  response.writeHead(code, { "Content-Type": "application/json" });
  response.end(code === 204 ? undefined : JSON.stringify(data));
}

export function handleAdminFixture(request, response, url) {
  const [resource, id, action = id && "detail"] = url.pathname.split("/").slice(3);
  return respondAsAdmin(request, response, (body) =>
    handlers[resource]?.({ method: request.method, id, action, body, query: url.searchParams }),
  );
}
