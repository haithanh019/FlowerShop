import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import QuickLinks from "@/components/layouts/quick-links";
import { createQueryClient } from "@/lib/query/query-client";

let session;
let answers;
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ session }) }));

beforeEach(() => {
  session = null;
  answers = {};
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path) => Response.json(answers[path.split("/")[3].split("?")[0]])),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.scrollY = 0;
});

function show() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <main id="main-content" tabIndex={-1} />
      <QuickLinks />
    </QueryClientProvider>,
  );
}
function scrollPageTo(position) {
  window.scrollY = position;
  fireEvent.scroll(window);
}
const toTop = () => screen.queryByRole("button", { name: "Lên đầu trang" });
const link = (name) => screen.getByRole("link", { name });

it("leads a guest to the chat and the cart", () => {
  show();
  expect(link("Chat với shop")).toHaveAttribute("href", "/messages");
  expect(link("Giỏ hàng")).toHaveAttribute("href", "/cart");
  expect(fetch).not.toHaveBeenCalled();
});

it("offers the way up only after scrolling and moves the focus to the page", () => {
  show();
  expect(toTop()).not.toBeInTheDocument();
  scrollPageTo(window.innerHeight);
  fireEvent.click(toTop());
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "smooth" });
  expect(screen.getByRole("main")).toHaveFocus();

  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  fireEvent.click(toTop());
  expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "auto" });
  scrollPageTo(0);
  expect(toTop()).not.toBeInTheDocument();
});

it("leads the shop to its messages with their number and without a cart", async () => {
  session = { accountId: "20000000-0000-4000-8000-000000000001", role: "Admin" };
  answers["adminChat.unread"] = {
    messageCount: 3,
    customerCount: 1,
    customerId: "10000000-0000-4000-8000-000000000001",
    customerName: "Lan",
    latestMessage: {
      messageId: "95000000-0000-4000-8000-000000000001",
      fromShop: false,
      content: "Shop ơi",
      isRead: false,
      createdAtUtc: "2026-12-21T07:00:00Z",
    },
  };
  show();
  expect(await screen.findByText(/3 tin mới/)).toBeInTheDocument();
  expect(link(/^Tin nhắn/)).toHaveAttribute("href", "/admin/messages");
  expect(screen.queryByRole("link", { name: "Giỏ hàng" })).not.toBeInTheDocument();
});
