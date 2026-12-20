import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminOrderDetail from "@/features/admin-orders/admin-order-detail";
import AdminOrderList from "@/features/admin-orders/admin-order-list";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";
import { buildListHref, parseChoice, parseText } from "@/utils/list-href";

const accountId = "10000000-0000-4000-8000-000000000002";
const orderId = "60000001-0000-4000-8000-000000000001";
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const base = {
  orderId,
  orderCode: "FS-1",
  status: 0,
  recipientName: "Người Nhận",
  totalAmount: 180000,
  createdAt: "2026-12-20T10:00:00",
};
const detail = {
  ...base,
  recipientPhone: "0912345678",
  shippingAddressLine: "1 Lê Lợi",
  shippingWard: "Bến Nghé",
  shippingDistrict: "Quận 1",
  shippingProvince: "TP. Hồ Chí Minh",
  shippingCountryCode: "VN",
  subtotal: 180000,
  shippingFee: 0,
  discountAmount: 0,
  items: [],
};
let order;
let receivedAmount;
let write;

beforeEach(() => {
  push.mockReset();
  vi.mocked(notify).mockReset();
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  order = { ...detail, payments: [{ method: 1, status: 0 }] };
  receivedAmount = 0;
  write = () => Response.json({});
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) => {
      if (method !== "GET") return write();
      return Response.json(
        path.includes("detail")
          ? { customerEmail: "a@example.test", onlineReceivedAmount: receivedAmount, order }
          : {
              items: [{ ...base, customerEmail: "a@example.test", totalQuantity: 1 }],
              totalPages: 2,
            },
      );
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(ui) {
  render(<QueryClientProvider client={createQueryClient()}>{ui}</QueryClientProvider>);
}
const writes = () => fetch.mock.calls.filter(([, { method }]) => method !== "GET");

it("keeps only usable filters from the URL", () => {
  const statuses = { Pending: 0, Confirmed: 1 };
  expect(parseChoice("0", statuses)).toBe(0);
  for (const value of ["", "01", "9", ["1"], undefined]) {
    expect(parseChoice(value, statuses)).toBeUndefined();
  }
  expect(parseText("  FS-12 ", 4)).toBe("FS-1");
  expect(parseText(["a"], 4)).toBeUndefined();
  expect(buildListHref("/a", { status: 0, code: "", page: 1 })).toBe("/a?status=0");
});

it("filters orders and keeps the filter while paging", async () => {
  show(<AdminOrderList accountId={accountId} status={0} payment={2} code="FS" page={1} />);
  expect(await screen.findByRole("link", { name: "FS-1" })).toHaveAttribute(
    "href",
    `/admin/orders/${orderId}`,
  );
  expect(fetch.mock.calls[0][0]).toBe(
    "/api/private/adminOrders.list?page=1&pageSize=10&status=0&paymentStatus=2&orderCodeKeyword=FS",
  );
  expect(screen.getByRole("link", { name: "Trang tiếp theo" })).toHaveAttribute(
    "href",
    "/admin/orders?status=0&payment=2&code=FS&page=2",
  );
  fireEvent.change(screen.getByLabelText("Trạng thái"), { target: { value: "3" } });
  fireEvent.change(screen.getByLabelText("Thanh toán"), { target: { value: "" } });
  fireEvent.change(screen.getByLabelText("Mã đơn hàng"), { target: { value: " " } });
  fireEvent.submit(screen.getByRole("search"));
  expect(push).toHaveBeenCalledExactlyOnceWith("/admin/orders?status=3");
});

it("sends the next status once and offers the following step", async () => {
  show(<AdminOrderDetail accountId={accountId} orderId={orderId} />);
  fireEvent.click(await screen.findByRole("button", { name: "Xác nhận đơn" }));
  order = { ...order, status: 1 };
  const confirm = screen.getByRole("button", { name: "Xác nhận" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(await screen.findByRole("button", { name: "Bắt đầu chuẩn bị" })).toBeInTheDocument();
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("success", "Đã cập nhật trạng thái đơn hàng.");
  });
  expect(writes()).toHaveLength(1);
  expect(writes()[0][0]).toBe(`/api/private/adminOrders.updateStatus/${orderId}`);
  expect(JSON.parse(writes()[0][1].body)).toEqual({ status: 1 });
});

it("does not offer to confirm a transfer order before the money arrives", async () => {
  order = { ...order, payments: [{ method: 2, status: 0, expiresAt: "2026-12-20T10:15:00" }] };
  show(<AdminOrderDetail accountId={accountId} orderId={orderId} />);
  expect(await screen.findByText(/Khách hàng chưa chuyển khoản/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Hủy đơn hàng" })).toBeInTheDocument();
});

it("records a refund once with the code of the transfer", async () => {
  const payment = { method: 2, status: 6 };
  order = { ...order, status: 5, payments: [payment] };
  receivedAmount = 100000;
  write = () => {
    order = {
      ...order,
      payments: [
        { ...payment, status: 5, refundedAt: "2026-12-20T11:00:00", refundReference: "FT-1" },
      ],
    };
    return Response.json({ paymentStatus: 5 });
  };
  show(<AdminOrderDetail accountId={accountId} orderId={orderId} />);
  // The amount that arrived, not the total of the order.
  expect(await screen.findByText(/100\.000\s*₫/)).toBeInTheDocument();
  const submit = screen.getByRole("button", { name: "Đã hoàn tiền" });
  fireEvent.click(submit);
  expect(await screen.findByText("Vui lòng nhập mã giao dịch.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Mã giao dịch hoàn tiền"), {
    target: { value: " FT-1 " },
  });
  fireEvent.click(submit);
  expect(await screen.findByText(/mã giao dịch FT-1/)).toBeInTheDocument();
  expect(writes()).toHaveLength(1);
  expect(writes()[0][0]).toBe(`/api/private/adminOrders.confirmRefund/${orderId}`);
  expect(JSON.parse(writes()[0][1].body)).toEqual({ transactionReference: "FT-1" });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("points out a transfer of another amount", async () => {
  order = { ...order, payments: [{ method: 2, status: 0 }] };
  receivedAmount = 100000;
  show(<AdminOrderDetail accountId={accountId} orderId={orderId} />);
  expect(await screen.findByText(/khác với tổng tiền/)).toBeInTheDocument();
});

it("asks for the cash before an order can be delivered", async () => {
  order = { ...order, status: 3 };
  show(<AdminOrderDetail accountId={accountId} orderId={orderId} />);
  expect(await screen.findByRole("button", { name: "Đã thu tiền COD" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Xác nhận đã giao" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Hủy đơn hàng" })).not.toBeInTheDocument();
});

it("explains a refused change and shows the real status", async () => {
  write = () =>
    Response.json({ status: 409, code: "INVALID_ORDER_STATUS_TRANSITION" }, { status: 409 });
  show(<AdminOrderDetail accountId={accountId} orderId={orderId} />);
  fireEvent.click(await screen.findByRole("button", { name: "Hủy đơn hàng" }));
  order = { ...order, status: 5 };
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận hủy" }));
  expect(await screen.findByText("Đã hủy")).toBeInTheDocument();
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("error", expect.stringContaining("đã được xử lý"));
  });
  expect(screen.queryByRole("button", { name: "Hủy đơn hàng" })).not.toBeInTheDocument();
});
