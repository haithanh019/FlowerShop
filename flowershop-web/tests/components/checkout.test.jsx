import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CheckoutView from "@/features/checkout/checkout-view";
import { createQueryClient } from "@/lib/query/query-client";

const accountId = "10000000-0000-4000-8000-000000000001";
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));

const address = (number, isDefault, province = "Tỉnh Quảng Bình") => ({
  addressId: `2000000${number}-0000-4000-8000-000000000001`,
  recipientName: `Người nhận ${number}`,
  recipientPhone: "0912345678",
  addressLine: `${number} Lê Lợi`,
  ward: "Bến Nghé",
  district: "Quận 1",
  province,
  countryCode: "VN",
  postalCode: null,
  isDefault,
});
const item = {
  id: "40000001-0000-4000-8000-000000000001",
  productId: "50000001-0000-4000-8000-000000000001",
  productName: "Bó hoa 1",
  productSlug: "bo-hoa-1",
  primaryImageUrl: null,
  unitPrice: 100000,
  quantity: 2,
  lineTotal: 200000,
  isAvailable: true,
};
const price = { subtotal: 200000, shippingFee: 0, discountAmount: 20000, totalAmount: 180000 };
const order = {
  orderId: "60000001-0000-4000-8000-000000000001",
  orderCode: "FS-TEST",
  items: [item],
  ...price,
};
const failure = (status, code) => Response.json({ status, code }, { status });
let responses;
let paymentMethods;

beforeEach(() => {
  paymentMethods = [1];
  responses = {
    "cart.get": () =>
      Response.json({ cartId: null, items: [item], totalQuantity: 2, subtotal: 200000 }),
    "addresses.list": () => Response.json([address(1, false), address(2, true)]),
    "vouchers.available": () => Response.json({ items: [] }),
    "orders.quote": (body) =>
      Response.json(
        body.voucherCode
          ? { voucherCode: "HOA10", paymentMethods, ...price }
          : { voucherCode: null, paymentMethods, ...price, discountAmount: 0, totalAmount: 200000 },
      ),
    "orders.checkout": () => Response.json(order, { status: 201 }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, init) =>
      responses[path.split(/[/?]/)[3]](init?.body && JSON.parse(init.body)),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <CheckoutView accountId={accountId} />
    </QueryClientProvider>,
  );
}
const bodies = (key) =>
  fetch.mock.calls
    .filter(([path]) => path.startsWith(`/api/private/${key}`))
    .map(([, init]) => JSON.parse(init.body));
function voucherInput() {
  fireEvent.click(screen.getByRole("button", { name: "Nhập hoặc chọn mã giảm giá" }));
  return screen.getByLabelText("Nhập mã");
}
async function readyButton() {
  const button = await screen.findByRole("button", { name: "Đặt hàng" });
  await waitFor(() => {
    expect(button).toBeEnabled();
  });
  return button;
}

it("orders once with the default address, COD and no voucher", async () => {
  show();
  const button = await readyButton();
  expect(screen.getByRole("radio", { name: /Người nhận 2/ })).toBeChecked();
  expect(screen.getByText("Tổng thanh toán", { selector: "dt" }).nextSibling).toHaveTextContent(
    /200\.000\s*₫/,
  );
  expect(screen.getByText("Miễn phí")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Thêm ghi chú cho cửa hàng" }));
  expect(screen.getByLabelText("Ghi chú cho cửa hàng")).toHaveFocus();
  fireEvent.change(screen.getByLabelText("Ghi chú cho cửa hàng"), {
    target: { value: "  Giao buổi sáng  " },
  });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(await screen.findByText("FS-TEST")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1, name: "Đặt hàng thành công" })).toHaveFocus();
  expect(bodies("orders.checkout")).toEqual([
    {
      checkoutRequestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      shippingAddressId: address(2).addressId,
      paymentMethod: 1,
      note: "Giao buổi sáng",
      voucherCode: null,
      expectedTotalAmount: 200000,
    },
  ]);
});

it("offers only addresses in the delivery area", async () => {
  const outside = address(2, true, "Tỉnh Quảng Trị");
  responses["addresses.list"] = () => Response.json([address(1, false, "Quảng Bình"), outside]);
  show();
  const button = await readyButton();
  expect(
    screen.getByRole("radio", { name: /Người nhận 2.*Ngoài khu vực giao hàng/ }),
  ).toBeDisabled();
  expect(screen.getByRole("radio", { name: /Người nhận 1/ })).toBeChecked();
  fireEvent.click(button);
  await screen.findByText("FS-TEST");
  expect(bodies("orders.checkout")[0].shippingAddressId).toBe(address(1).addressId);
});

it("does not order without an address in the delivery area", async () => {
  responses["addresses.list"] = () => Response.json([address(1, true, "TP. Hồ Chí Minh")]);
  show();
  expect(
    await screen.findByText(/Hãy thêm địa chỉ nhận hàng trong tỉnh Quảng Bình cũ/),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Đặt hàng" })).toBeDisabled();
});

it("orders with a bank transfer and then offers the payment page", async () => {
  // 3 is a method that this website does not know how to handle.
  paymentMethods = [1, 2, 3];
  responses["orders.openPayment"] = () => failure(503, "BACKEND_UNAVAILABLE");
  show();
  await readyButton();
  expect(screen.getByRole("radio", { name: /Tiền mặt/ })).toBeChecked();
  expect(screen.queryByRole("radio", { name: "VNPay" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: "Chuyển khoản ngân hàng" }));
  fireEvent.click(await readyButton());
  expect(
    await screen.findByRole("heading", { level: 1, name: "Đơn hàng đang chờ thanh toán" }),
  ).toHaveFocus();
  expect(bodies("orders.checkout")[0]).toMatchObject({ paymentMethod: 2 });
  const pay = screen.getByRole("button", { name: "Thanh toán ngay" });
  fireEvent.click(pay);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(pay).toBeEnabled();
});

it("returns to COD when the transfer is no longer offered", async () => {
  paymentMethods = [1, 2];
  show();
  await readyButton();
  fireEvent.click(screen.getByRole("radio", { name: "Chuyển khoản ngân hàng" }));
  paymentMethods = [1];
  const input = voucherInput();
  fireEvent.change(input, { target: { value: "HOA10" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByText(/Phương thức thanh toán: Tiền mặt/)).toBeInTheDocument();
  fireEvent.click(await readyButton());
  expect(await screen.findByText("FS-TEST")).toBeInTheDocument();
  expect(bodies("orders.checkout")[0]).toMatchObject({ paymentMethod: 1 });
});

it("checks a voucher before the order and shows the Backend total", async () => {
  show();
  const button = await readyButton();
  fireEvent.click(screen.getByRole("radio", { name: /Người nhận 1/ }));
  const input = voucherInput();
  fireEvent.change(input, { target: { value: "hoa10" } });
  fireEvent.click(button);
  expect(await screen.findByText(/Hãy bấm “Áp dụng”/)).toBeInTheDocument();
  expect(bodies("orders.checkout")).toHaveLength(0);

  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByText(/Đã áp dụng mã HOA10/)).toBeInTheDocument();
  expect(screen.getByText(/180\.000\s*₫/, { selector: "dd" })).toBeInTheDocument();
  fireEvent.click(await readyButton());
  expect(await screen.findByText("FS-TEST")).toBeInTheDocument();
  expect(bodies("orders.checkout")[0]).toMatchObject({
    shippingAddressId: address(1).addressId,
    voucherCode: "HOA10",
    expectedTotalAmount: 180000,
  });
});

it("explains a refused voucher and rejects an invalid code without a request", async () => {
  const { "orders.quote": plainQuote } = responses;
  responses["orders.quote"] = (body) =>
    body.voucherCode ? failure(409, "VOUCHER_EXPIRED") : plainQuote(body);
  show();
  await readyButton();
  const input = voucherInput();
  fireEvent.change(input, { target: { value: "mã lạ" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  expect(await screen.findByText(/Mã chỉ gồm chữ không dấu/)).toBeInTheDocument();
  expect(bodies("orders.quote")).toEqual([{ voucherCode: null }]);
  fireEvent.change(input, { target: { value: "CU" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  expect(await screen.findByText("Mã giảm giá đã hết hạn.")).toBeInTheDocument();
});

it("repeats exactly the same request after an uncertain result", async () => {
  responses["orders.checkout"] = () => failure(504, "REQUEST_TIMEOUT");
  show();
  fireEvent.click(await readyButton());
  const again = await screen.findByRole("button", { name: "Kiểm tra lại" });
  expect(screen.queryByRole("button", { name: "Đặt hàng" })).not.toBeInTheDocument();
  // The session ended meanwhile: the result is still unknown.
  responses["orders.checkout"] = () => failure(401, "SESSION_REQUIRED");
  fireEvent.click(again);
  await waitFor(() => {
    expect(bodies("orders.checkout")).toHaveLength(2);
    expect(again).toBeEnabled();
  });
  responses["orders.checkout"] = () => Response.json(order, { status: 200 });
  fireEvent.click(again);
  expect(await screen.findByText("FS-TEST")).toBeInTheDocument();
  const [first, second, third] = bodies("orders.checkout");
  expect(second).toEqual(first);
  expect(third).toEqual(first);
});

it("returns to the form with a new request after a refusal", async () => {
  responses["orders.checkout"] = () => failure(409, "INSUFFICIENT_STOCK");
  show();
  fireEvent.click(await readyButton());
  expect(await screen.findByText(/trong kho không đủ/)).toBeInTheDocument();
  fireEvent.click(await readyButton());
  await waitFor(() => {
    expect(bodies("orders.checkout")).toHaveLength(2);
  });
  const [first, second] = bodies("orders.checkout");
  expect(second.checkoutRequestId).not.toBe(first.checkoutRequestId);
});

it("asks for the amounts again when the total changed, before another order", async () => {
  show();
  await readyButton();
  const input = voucherInput();
  fireEvent.change(input, { target: { value: "HOA10" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByText(/Đã áp dụng mã HOA10/)).toBeInTheDocument();
  responses["orders.checkout"] = () => failure(409, "CHECKOUT_TOTAL_CHANGED");
  responses["orders.quote"] = () =>
    Response.json({
      voucherCode: null,
      paymentMethods,
      ...price,
      shippingFee: 30000,
      totalAmount: 230000,
    });
  fireEvent.click(await readyButton());
  expect(await screen.findByText(/Tổng tiền vừa thay đổi/)).toBeInTheDocument();
  expect(await screen.findByText(/230\.000\s*₫/, { selector: "dd" })).toBeInTheDocument();
  // The voucher must be applied again at the new amounts.
  expect(screen.queryByText(/Đã áp dụng mã/)).not.toBeInTheDocument();
  fireEvent.click(await readyButton());
  expect(await screen.findByText(/Hãy bấm “Áp dụng”/)).toBeInTheDocument();
  expect(bodies("orders.checkout")).toHaveLength(1);
});

it("does not order while the total is unknown", async () => {
  const { "orders.quote": quote } = responses;
  responses["orders.quote"] = () => failure(409, "CART_PRODUCT_UNAVAILABLE");
  show();
  const again = await screen.findByRole("button", { name: "Tính lại" });
  expect(screen.getByRole("button", { name: "Đặt hàng" })).toBeDisabled();
  responses["orders.quote"] = quote;
  fireEvent.click(again);
  await readyButton();
});

it("blocks the order without an address or with an unavailable item", async () => {
  responses["addresses.list"] = () => Response.json([]);
  responses["cart.get"] = () =>
    Response.json({
      cartId: null,
      items: [{ ...item, isAvailable: false }],
      totalQuantity: 2,
      subtotal: 0,
    });
  show();
  expect(await screen.findByText(/Hãy thêm địa chỉ nhận hàng/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "sửa giỏ hàng" })).toHaveAttribute("href", "/cart");
  expect(screen.getByRole("button", { name: "Đặt hàng" })).toBeDisabled();
});

it("shows an empty cart", async () => {
  responses["cart.get"] = () =>
    Response.json({ cartId: null, items: [], totalQuantity: 0, subtotal: 0 });
  show();
  expect(await screen.findByText("Giỏ hàng trống")).toBeInTheDocument();
});
