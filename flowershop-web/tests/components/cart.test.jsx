import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AddToCart from "@/features/cart/add-to-cart";
import CartCount from "@/features/cart/cart-count";
import { mapCart } from "@/features/cart/cart-service";
import CartPreview from "@/features/cart/cart-preview";
import CartView from "@/features/cart/cart-view";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";

const accountId = "10000000-0000-4000-8000-000000000001";
const auth = vi.hoisted(() => ({ value: {} }));
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => auth.value }));
const push = vi.hoisted(() => vi.fn());
const pathname = vi.hoisted(() => ({ value: "/" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => pathname.value,
}));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const item = (number, overrides = {}) => ({
  id: `4000000${number}-0000-4000-8000-000000000001`,
  productId: `5000000${number}-0000-4000-8000-000000000001`,
  productName: `Bó hoa ${number}`,
  productSlug: `bo-hoa-${number}`,
  primaryImageUrl: null,
  unitPrice: 100000,
  quantity: 2,
  lineTotal: 200000,
  isAvailable: true,
  ...overrides,
});
const cartOf = (items, subtotal = 200000) => ({
  cartId: null,
  items,
  totalQuantity: items.reduce((sum, { quantity }) => sum + quantity, 0),
  subtotal,
});
const product = { id: item(1).productId, name: "Bó hoa 1", slug: "bo-hoa-1", isInStock: true };
const failure = (status, code) => Response.json({ status, code }, { status });
let cart;
let write;

beforeEach(() => {
  vi.mocked(notify).mockReset();
  auth.value = {
    status: "authenticated",
    session: { accountId, role: "Customer" },
    refreshSession: vi.fn(),
  };
  cart = cartOf([item(1)]);
  write = () => new Response(null, { status: 204 });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) => (method === "GET" ? Response.json(cart) : write())),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(ui) {
  render(<QueryClientProvider client={createQueryClient()}>{ui}</QueryClientProvider>);
}
const calls = (method) => fetch.mock.calls.filter(([, init]) => init.method === method);
const quantityInput = () => screen.findByLabelText("Số lượng");

it("rejects malformed carts but tolerates an unusable image", () => {
  for (const broken of [
    null,
    { ...cart, subtotal: "1" },
    cartOf([item(1, { quantity: 0 })]),
    cartOf([item(1, { unitPrice: -1 })]),
  ]) {
    expect(() => mapCart(broken)).toThrow(TypeError);
  }
  const unsafe = mapCart(cartOf([item(1, { primaryImageUrl: "javascript:alert(1)" })]));
  expect(unsafe.items[0].imageUrl).toBeNull();
});

it("shows the Backend totals and explains unavailable items", async () => {
  cart = cartOf([item(1), item(2, { isAvailable: false })], 200000);
  show(<CartView accountId={accountId} />);
  const summary = await screen.findByRole("region", { name: "Tóm tắt giỏ hàng" });
  expect(summary).toHaveTextContent(/Số lượng4/);
  expect(summary).toHaveTextContent(/200\.000\s*₫/);
  expect(summary).toHaveTextContent("Tạm tính không gồm các sản phẩm chưa thể đặt mua.");
  expect(screen.getAllByText(/đã ngừng bán hoặc không đủ số lượng/)).toHaveLength(1);
});

it("tells how much is missing for free delivery", async () => {
  show(<CartView accountId={accountId} />);
  expect(await screen.findByText(/^Mua thêm/)).toHaveTextContent(
    /Mua thêm 800\.000\s*₫ để được miễn phí giao hàng/,
  );
  cart = cartOf([item(1, { quantity: 10, lineTotal: 1000000 })], 1000000);
  fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng" }));
  expect(await screen.findByText("Đơn của bạn được miễn phí giao hàng.")).toBeInTheDocument();
});

it("previews the cart for a mouse, not for touch and not on the cart page", async () => {
  cart = cartOf(
    [1, 2, 3, 4, 5].map((number) => item(number)),
    1000000,
  );
  const link = <a href="/cart">Giỏ hàng</a>;
  show(<CartPreview accountId={accountId}>{link}</CartPreview>);
  const area = screen.getByText("Giỏ hàng").parentElement;
  const enter = async (pointerType) => {
    fireEvent.pointerOver(area, { pointerType });
    await new Promise((resolve) => setTimeout(resolve, 200));
  };
  await enter("touch");
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
  fireEvent.pointerOut(area);
  await enter("mouse");
  const panel = await screen.findByRole("region", { name: "Xem nhanh giỏ hàng" });
  expect(await within(panel).findAllByRole("listitem")).toHaveLength(4);
  expect(panel).toHaveTextContent("và 1 sản phẩm khác trong giỏ");
  expect(panel).toHaveTextContent(/Tạm tính1\.000\.000\s*₫/);
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
});

it("sends one request for a typed quantity and reads the cart again", async () => {
  show(<CartView accountId={accountId} />);
  const input = await quantityInput();
  fireEvent.change(input, { target: { value: "1" } });
  fireEvent.change(input, { target: { value: "12" } });
  expect(calls("PUT")).toHaveLength(0);
  cart = cartOf([item(1, { quantity: 12, lineTotal: 1200000 })], 1200000);
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.blur(input);
  await waitFor(() => {
    expect(screen.getAllByText(/1\.200\.000\s*₫/)).toHaveLength(3);
  });
  expect(calls("PUT")).toHaveLength(1);
  expect(calls("PUT")[0][0]).toBe(`/api/private/cart.updateItem/${item(1).id}`);
  expect(JSON.parse(calls("PUT")[0][1].body)).toEqual({ quantity: 12 });
});

it("restores the quantity after invalid input or a stock conflict", async () => {
  show(<CartView accountId={accountId} />);
  const input = await quantityInput();
  for (const value of ["0", "", "1.5", "abc", "9999999999"]) {
    fireEvent.change(input, { target: { value } });
    fireEvent.blur(input);
    expect(input).toHaveValue("2");
  }
  expect(calls("PUT")).toHaveLength(0);
  write = () => failure(409, "INSUFFICIENT_STOCK");
  fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng" }));
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("error", expect.stringContaining("trong kho không đủ"));
  });
  expect(input).toHaveValue("2");
});

it("removes an item and shows the empty cart", async () => {
  show(<CartView accountId={accountId} />);
  const remove = await screen.findByRole("button", { name: "Xóa Bó hoa 1 khỏi giỏ hàng" });
  cart = cartOf([], 0);
  fireEvent.click(remove);
  expect(await screen.findByText("Giỏ hàng trống")).toBeInTheDocument();
  expect(calls("DELETE")[0][0]).toBe(`/api/private/cart.removeItem/${item(1).id}`);
  expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
});

it("adds the chosen quantity once and never retries a failed add", async () => {
  write = () => failure(504, "REQUEST_TIMEOUT");
  show(<AddToCart product={product} />);
  const group = screen.getByRole("group", { name: "Số lượng mua" });
  fireEvent.click(within(group).getByRole("button", { name: "Tăng số lượng" }));
  const add = screen.getByRole("button", { name: "Thêm vào giỏ" });
  fireEvent.click(add);
  fireEvent.click(add);
  expect(await screen.findByRole("alert")).toHaveTextContent(/kiểm tra kết quả trước khi thử lại/);
  expect(calls("POST")).toHaveLength(1);
  expect(JSON.parse(calls("POST")[0][1].body)).toEqual({ productId: product.id, quantity: 2 });
  write = () => new Response(null, { status: 204 });
  fireEvent.click(add);
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith(
      "success",
      "Đã thêm vào giỏ hàng",
      expect.objectContaining({ description: product.name }),
    );
  });
});

it("buys at once: adds the product, then opens the checkout", async () => {
  push.mockReset();
  write = () => failure(409, "INSUFFICIENT_STOCK");
  show(<AddToCart product={product} />);
  const buy = screen.getByRole("button", { name: "Mua ngay" });
  fireEvent.click(buy);
  expect(await screen.findByRole("alert")).toHaveTextContent(/trong kho không đủ/);
  expect(push).not.toHaveBeenCalled();
  expect(buy).toBeEnabled();
  write = () => new Response(null, { status: 204 });
  fireEvent.click(buy);
  fireEvent.click(buy);
  await waitFor(() => {
    expect(push).toHaveBeenCalledWith("/checkout");
  });
  expect(calls("POST")).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Thêm vào giỏ" })).toBeDisabled();
});

it("offers buying only to customers and only when in stock", () => {
  show(<AddToCart product={{ ...product, isInStock: false }} />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  auth.value = { status: "loading", session: null };
  show(<AddToCart product={product} />);
  expect(screen.getByRole("button", { name: "Thêm vào giỏ" })).toBeDisabled();
  auth.value = { status: "guest", session: null };
  show(<AddToCart product={product} />);
  expect(screen.getByRole("link", { name: "Đăng nhập để mua hàng" })).toHaveAttribute(
    "href",
    expect.stringMatching(/^\/login\?next=%2Fproducts%2F/),
  );
});

it("hides the header count when the cart is empty or cannot be read", async () => {
  cart = cartOf([item(1, { quantity: 120 })]);
  show(<CartCount accountId={accountId} />);
  expect(await screen.findByText("99+")).toBeInTheDocument();
  cart = { broken: true };
  show(<CartCount accountId="10000000-0000-4000-8000-000000000009" />);
  await waitFor(() => {
    expect(calls("GET")).toHaveLength(2);
  });
  expect(screen.getAllByText("99+")).toHaveLength(1);
  expect(auth.value.refreshSession).not.toHaveBeenCalled();
});
