import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import OrderDetail from "@/features/orders/order-detail";
import OrderList from "@/features/orders/order-list";
import { mapOrderDetail, mapOrderSummary } from "@/features/orders/order-service";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";

const accountId = "10000000-0000-4000-8000-000000000001";
const orderId = "60000001-0000-4000-8000-000000000001";
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const base = {
  orderId,
  orderCode: "FS-TEST",
  status: 0,
  totalAmount: 180000,
  createdAt: "2026-12-20T20:30:00.1",
};
const summary = { ...base, paymentMethod: 1, paymentStatus: 0, totalQuantity: 2 };
const detail = {
  ...base,
  recipientName: "Người Nhận",
  recipientPhone: "0912345678",
  shippingAddressLine: "1 Lê Lợi",
  shippingWard: "Bến Nghé",
  shippingDistrict: "Quận 1",
  shippingProvince: "TP. Hồ Chí Minh",
  shippingCountryCode: "VN",
  shippingPostalCode: null,
  note: null,
  subtotal: 200000,
  shippingFee: 0,
  discountAmount: 20000,
  items: [
    {
      productId: "50000001-0000-4000-8000-000000000001",
      productName: "Bó hoa 1",
      unitPrice: 100000,
      quantity: 2,
      lineTotal: 200000,
    },
  ],
  payments: [{ method: 1, status: 0 }],
};
let responses;

beforeEach(() => {
  vi.mocked(notify).mockReset();
  push.mockReset();
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  responses = {
    "orders.list": () => Response.json({ items: [summary], totalPages: 3 }),
    "orders.detail": () => Response.json(detail),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path) => responses[path.split(/[/?]/)[3]]()),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(ui) {
  return render(<QueryClientProvider client={createQueryClient()}>{ui}</QueryClientProvider>);
}
const cancelCalls = () => fetch.mock.calls.filter(([path]) => path.includes("orders.cancel"));
async function confirmCancel() {
  fireEvent.click(await screen.findByRole("button", { name: "Hủy đơn hàng" }));
  const confirm = screen.getByRole("button", { name: "Xác nhận hủy" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
}

it("reads the time as UTC and rejects unknown statuses", () => {
  expect(mapOrderDetail(detail).createdAt).toBe("2026-12-20T20:30:00.1Z");
  expect(mapOrderDetail({ ...detail, createdAt: "2026-12-20T20:30:00Z" }).createdAt).toBe(
    "2026-12-20T20:30:00Z",
  );
  expect(() => mapOrderDetail({ ...detail, status: 9 })).toThrow(TypeError);
  expect(() => mapOrderSummary({ ...summary, createdAt: null })).toThrow(TypeError);
  expect(mapOrderDetail({ ...detail, payments: [] }).payment).toBeNull();
});

it("lists orders in Vietnam time with links for every page", async () => {
  show(<OrderList accountId={accountId} page={2} />);
  // Without the product, as an older Backend answers, the code stands for the order.
  expect(await screen.findByRole("link", { name: "FS-TEST" })).toHaveAttribute(
    "href",
    `/orders/${orderId}`,
  );
  expect(screen.getByText(/21\/12\/2026/)).toBeInTheDocument();
  expect(screen.getByText("Tiệm sẽ sớm xác nhận đơn của bạn")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Trang trước" })).toHaveAttribute("href", "/orders");
  expect(screen.getByRole("link", { name: "Trang tiếp theo" })).toHaveAttribute(
    "href",
    "/orders?page=3",
  );
  expect(fetch.mock.calls[0][0]).toBe("/api/private/orders.list?page=2&pageSize=10");
});

it("filters by status and keeps the filter on every page", async () => {
  responses["orders.list"] = () =>
    Response.json({
      items: [
        {
          ...summary,
          status: 3,
          firstProductId: detail.items[0].productId,
          firstProductName: "Bó hoa 1",
          productCount: 3,
        },
      ],
      totalPages: 2,
    });
  show(<OrderList accountId={accountId} page={1} status={3} />);
  expect(await screen.findByRole("link", { name: "Bó hoa 1" })).toBeInTheDocument();
  expect(screen.getByText(/và 2 món khác/)).toBeInTheDocument();
  expect(screen.getByText("Tiệm đang giao hàng tới bạn")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Mua lại/ })).not.toBeInTheDocument();
  const filter = within(screen.getByRole("navigation", { name: "Lọc đơn hàng" }));
  expect(filter.getByRole("link", { name: "Đang giao" })).toHaveAttribute("aria-current", "page");
  expect(filter.getByRole("link", { name: "Đã hủy" })).toHaveAttribute("href", "/orders?status=5");
  expect(screen.getByRole("link", { name: "Trang tiếp theo" })).toHaveAttribute(
    "href",
    "/orders?status=3&page=2",
  );
  expect(fetch.mock.calls[0][0]).toBe("/api/private/orders.list?page=1&pageSize=10&status=3");
});

it("buys an old order again, names what is sold out and opens the cart", async () => {
  const second = {
    ...detail.items[0],
    productId: "50000001-0000-4000-8000-000000000002",
    productName: "Bánh kem 2",
  };
  responses["orders.list"] = () =>
    Response.json({ items: [{ ...summary, status: 4 }], totalPages: 1 });
  responses["orders.detail"] = () =>
    Response.json({ ...detail, status: 4, items: [...detail.items, second] });
  const answers = [
    new Response(null, { status: 204 }),
    Response.json({ status: 409, code: "INSUFFICIENT_STOCK" }, { status: 409 }),
  ];
  responses["cart.addItem"] = () => answers.shift();
  show(<OrderList accountId={accountId} page={1} />);
  const again = await screen.findByRole("button", { name: "Mua lại FS-TEST" });
  fireEvent.click(again);
  fireEvent.click(again);
  await waitFor(() => {
    expect(push).toHaveBeenCalledWith("/cart");
  });
  const added = fetch.mock.calls.filter(([path]) => path.includes("cart.addItem"));
  expect(added.map(([, { body }]) => JSON.parse(body))).toEqual([
    { productId: detail.items[0].productId, quantity: 2 },
    { productId: second.productId, quantity: 2 },
  ]);
  expect(notify).toHaveBeenCalledWith("warning", expect.any(String), {
    description: expect.stringContaining("Bánh kem 2"),
  });
});

it("stays on the page when nothing of the old order can be bought", async () => {
  responses["orders.detail"] = () => Response.json({ ...detail, status: 5 });
  responses["cart.addItem"] = () =>
    Response.json({ status: 409, code: "INSUFFICIENT_STOCK" }, { status: 409 });
  show(<OrderDetail accountId={accountId} orderId={orderId} />);
  fireEvent.click(await screen.findByRole("button", { name: "Mua lại FS-TEST" }));
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("error", expect.stringContaining("không đủ hàng"));
  });
  expect(push).not.toHaveBeenCalled();
});

it("offers the shop for an empty history", async () => {
  responses["orders.list"] = () => Response.json({ items: [], totalPages: 0 });
  show(<OrderList accountId={accountId} page={1} />);
  expect(await screen.findByRole("link", { name: "Xem sản phẩm" })).toHaveAttribute(
    "href",
    "/products",
  );
});

it("cancels a pending order once and shows the new status", async () => {
  responses["orders.cancel"] = () => {
    responses["orders.detail"] = () => Response.json({ ...detail, status: 5 });
    return Response.json({ orderId });
  };
  show(<OrderDetail accountId={accountId} orderId={orderId} />);
  expect(await screen.findByText(/180\.000\s*₫/)).toBeInTheDocument();
  await confirmCancel();
  expect(await screen.findByText("Đã hủy")).toBeInTheDocument();
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("success", "Đã hủy đơn hàng.");
  });
  expect(cancelCalls()).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Hủy đơn hàng" })).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
});

it("marks the current step of an order and drops the steps once it is cancelled", async () => {
  responses["orders.detail"] = () => Response.json({ ...detail, status: 2 });
  const { unmount } = show(<OrderDetail accountId={accountId} orderId={orderId} />);
  const steps = within(await screen.findByRole("list", { name: "Tiến trình đơn hàng" }));
  expect(steps.getAllByRole("listitem")).toHaveLength(5);
  expect(steps.getByText("Chuẩn bị")).toHaveAttribute("aria-current", "step");
  unmount();
  responses["orders.detail"] = () => Response.json({ ...detail, status: 5 });
  show(<OrderDetail accountId={accountId} orderId={orderId} />);
  expect(await screen.findByText("Đã hủy")).toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "Tiến trình đơn hàng" })).not.toBeInTheDocument();
});

it("asks the Backend about the money and shows the order as paid", async () => {
  const payment = { method: 2, status: 0, expiresAt: "2026-12-20T20:45:00" };
  responses["orders.detail"] = () => Response.json({ ...detail, payments: [payment] });
  responses["orders.refreshPayment"] = () => Response.json({ paymentStatus: 0 });
  responses["orders.openPayment"] = () => {
    responses["orders.detail"] = () =>
      Response.json({ ...detail, payments: [{ ...payment, status: 2 }] });
    return Response.json({ status: 409, code: "ONLINE_PAYMENT_ALREADY_RECEIVED" }, { status: 409 });
  };
  show(<OrderDetail accountId={accountId} orderId={orderId} />);
  expect(await screen.findByText(/03:45/)).toBeInTheDocument();
  expect(screen.getByText(/tự cập nhật/)).toBeInTheDocument();
  // The money arrived just before the customer pressed the button again.
  fireEvent.click(screen.getByRole("button", { name: "Thanh toán ngay" }));
  expect(await screen.findByText(/Đã thanh toán/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Thanh toán ngay" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Hủy đơn hàng" }));
  expect(screen.getByText(/sẽ hoàn lại số tiền/)).toBeInTheDocument();
});

it("does not check payments of COD orders", async () => {
  show(<OrderDetail accountId={accountId} orderId={orderId} />);
  expect(await screen.findByText(/Tiền mặt khi nhận hàng/)).toBeInTheDocument();
  expect(fetch.mock.calls.map(([path]) => path)).toEqual([`/api/private/orders.detail/${orderId}`]);
});

it("shows the real status when the shop confirmed the order first", async () => {
  responses["orders.cancel"] = () => {
    responses["orders.detail"] = () => Response.json({ ...detail, status: 1 });
    return Response.json({ status: 409, code: "INVALID_ORDER_STATUS_TRANSITION" }, { status: 409 });
  };
  show(<OrderDetail accountId={accountId} orderId={orderId} />);
  await confirmCancel();
  expect(await screen.findByText("Đã xác nhận")).toBeInTheDocument();
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("error", expect.stringContaining("đã được xử lý"));
  });
  expect(screen.queryByRole("button", { name: "Hủy đơn hàng" })).not.toBeInTheDocument();
});

it("explains an order that does not exist", async () => {
  responses["orders.detail"] = () =>
    Response.json({ status: 404, code: "ORDER_NOT_FOUND" }, { status: 404 });
  show(<OrderDetail accountId={accountId} orderId={orderId} />);
  expect(await screen.findByText("Không tìm thấy đơn hàng này.")).toBeInTheDocument();
});
