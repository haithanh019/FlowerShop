import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import QuickAdd from "@/features/cart/quick-add";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";

const push = vi.fn();
const router = { push };
let auth;
let answer;
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => auth }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const product = {
  id: "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a",
  name: "Bó hồng đỏ",
  slug: "bo-hong-do",
  isInStock: true,
};
const session = (role) => ({ accountId: "20000000-0000-4000-8000-000000000001", role });

beforeEach(() => {
  push.mockReset();
  vi.mocked(notify).mockReset();
  auth = { status: "authenticated", session: session("Customer"), refreshSession: vi.fn() };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => answer()),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(change) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <QuickAdd product={{ ...product, ...change }} />
    </QueryClientProvider>,
  );
}
const button = () => screen.queryByRole("button", { name: "Thêm Bó hồng đỏ vào giỏ hàng" });

it("adds one piece once and offers the cart", async () => {
  let finish;
  answer = () =>
    new Promise((resolve) => {
      finish = () => resolve(new Response(null, { status: 204 }));
    });
  show();
  fireEvent.click(button());
  fireEvent.click(button());
  await waitFor(() => {
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  expect(button()).toBeDisabled();
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ productId: product.id, quantity: 1 });
  await act(async () => finish());
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith(
      "success",
      "Đã thêm vào giỏ hàng",
      expect.objectContaining({ description: "Bó hồng đỏ" }),
    );
  });
  notify.mock.lastCall[2].action.onClick();
  expect(push).toHaveBeenCalledWith("/cart");
  expect(button()).toBeEnabled();
});

it("explains a refusal and can be pressed again", async () => {
  answer = () => Response.json({ status: 409, code: "INSUFFICIENT_STOCK" }, { status: 409 });
  show();
  fireEvent.click(button());
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("error", expect.any(String));
  });
  expect(button()).toBeEnabled();
});

it("asks a guest to sign in and to come back to the product", () => {
  auth = { status: "guest", session: null };
  show();
  fireEvent.click(button());
  expect(push).toHaveBeenCalledWith("/login?next=%2Fproducts%2Fbo-hong-do");
  expect(fetch).not.toHaveBeenCalled();
});

it("is not offered to the shop, before the session is known or without stock", () => {
  auth = { status: "authenticated", session: session("Admin") };
  show();
  auth = { status: "loading", session: null };
  show();
  auth = { status: "guest", session: null };
  show({ isInStock: false });
  expect(button()).not.toBeInTheDocument();
});
