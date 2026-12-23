import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { inspectFixtureToken } from "./auth-fixture.mjs";

const STOCK = 5;
const PRICE = 450000;
// In memory for one Playwright run. Only cart.spec.js may change it.
let items = [];
const orders = new Map();

function price(voucherCode) {
  const subtotal = total(items.map(({ quantity }) => PRICE * quantity));
  const discountAmount = voucherCode ? 50000 : 0;
  return {
    subtotal,
    shippingFee: 30000,
    discountAmount,
    totalAmount: subtotal + 30000 - discountAmount,
  };
}

const total = (values) => values.reduce((sum, value) => sum + value, 0);

export async function handleCartFixture(request, response, url) {
  function send(status, data) {
    response.writeHead(status, status === 204 ? {} : { "Content-Type": "application/json" });
    response.end(status === 204 ? undefined : JSON.stringify(data));
  }
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const { status } = inspectFixtureToken(token, "Customer");
  if (status !== 200) return send(status, {});

  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null;

  if (url.pathname === "/api/vouchers/available") {
    return send(200, {
      items: [
        {
          code: "HOA50",
          description: null,
          discountType: 2,
          discountValue: 50000,
          minOrderAmount: 0,
          maxDiscountAmount: null,
          perUserLimit: null,
          startAtUtc: "2026-01-01T00:00:00Z",
          endAtUtc: "2030-01-01T00:00:00Z",
        },
      ],
    });
  }
  if (url.pathname === "/api/orders/checkout/quote") {
    return !body.voucherCode || body.voucherCode === "HOA50"
      ? send(200, {
          voucherCode: body.voucherCode,
          paymentMethods: [1, 2],
          ...price(body.voucherCode),
        })
      : send(404, { detail: "VOUCHER_NOT_FOUND" });
  }
  if (url.pathname === "/api/orders/checkout") {
    const existing = orders.get(body.checkoutRequestId);
    if (existing) return send(200, existing);
    if (!items.length) return send(409, { detail: "CART_EMPTY" });
    const order = {
      orderId: randomUUID(),
      orderCode: `FS-${body.checkoutRequestId.replaceAll("-", "")}`,
      items: items.map((item) => ({ ...item, lineTotal: PRICE * item.quantity })),
      ...price(body.voucherCode),
      status: 0,
      recipientName: "Người Nhận",
      recipientPhone: "0912345678",
      shippingAddressLine: "1 Lê Lợi",
      shippingWard: "Bến Nghé",
      shippingDistrict: "Quận 1",
      shippingProvince: "TP. Hồ Chí Minh",
      shippingCountryCode: "VN",
      shippingPostalCode: null,
      note: body.note,
      payments: [{ method: body.paymentMethod, status: 0, expiresAt: "2026-12-20T10:23:39.769" }],
      totalQuantity: total(items.map(({ quantity }) => quantity)),
      // Like the Backend: UTC without the "Z".
      createdAt: "2026-12-20T10:08:39.769",
    };
    orders.set(body.checkoutRequestId, order);
    items = [];
    return send(201, order);
  }
  if (url.pathname.startsWith("/api/orders")) {
    const [, , , orderId, action] = url.pathname.split("/");
    if (!orderId) {
      const status = url.searchParams.get("status");
      const found = [...orders.values()]
        .filter((order) => status === null || Number(status) === order.status)
        .map((order) => ({
          ...order,
          paymentMethod: order.payments[0].method,
          paymentStatus: order.payments[0].status,
          firstProductId: order.items[0].productId,
          firstProductName: order.items[0].productName,
          productCount: order.items.length,
        }));
      return send(200, { items: found, totalPages: 1 });
    }
    const order = [...orders.values()].find((value) => value.orderId === orderId);
    if (!order) return send(404, { detail: "ORDER_NOT_FOUND" });
    if (action === "cancel") order.status = 5;
    if (action === "payment") {
      if (url.pathname.endsWith("/link")) {
        order.payAttempted = true;
        return send(200, { checkoutUrl: "https://pay.example.test/web/1" });
      }
      // The money arrives after the customer has opened the payment page.
      if (order.payAttempted) order.payments = [{ ...order.payments[0], status: 2 }];
      return send(200, { paymentStatus: order.payments[0].status });
    }
    return send(200, order);
  }
  if (request.method === "GET") {
    return send(200, {
      cartId: null,
      items: items.map((item) => ({ ...item, lineTotal: PRICE * item.quantity })),
      totalQuantity: total(items.map(({ quantity }) => quantity)),
      subtotal: total(items.map(({ quantity }) => PRICE * quantity)),
    });
  }
  if (request.method === "POST") {
    const current = items.find(({ productId }) => productId === body.productId);
    const quantity = (current?.quantity ?? 0) + body.quantity;
    if (quantity > STOCK) return send(409, { detail: "INSUFFICIENT_STOCK" });
    if (current) current.quantity = quantity;
    else {
      items.push({
        id: randomUUID(),
        productId: body.productId,
        productName: "Sản phẩm trong giỏ",
        productSlug: "seo-san-pham-2",
        primaryImageUrl: null,
        unitPrice: PRICE,
        quantity,
        isAvailable: true,
      });
    }
    return send(204);
  }
  const current = items.find(({ id }) => id === url.pathname.split("/").at(-1));
  if (!current) return send(404, { detail: "CART_ITEM_NOT_FOUND" });
  if (request.method === "PUT") {
    if (body.quantity > STOCK) return send(409, { detail: "INSUFFICIENT_STOCK" });
    current.quantity = body.quantity;
  } else items = items.filter((item) => item !== current);
  return send(204);
}
