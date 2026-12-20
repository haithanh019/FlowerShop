import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import NotificationList from "@/features/notifications/notification-list";
import { mapNotificationPage } from "@/features/notifications/notification-service";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";

const accountId = "10000000-0000-4000-8000-000000000001";
const orderId = "60000000-0000-4000-8000-000000000001";
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const item = {
  notificationId: "90000000-0000-4000-8000-000000000001",
  title: "Đơn hàng đã được xác nhận",
  content: "Cửa hàng đã xác nhận đơn hàng.",
  targetUrl: `/orders/${orderId}`,
  orderId,
  isRead: false,
  createdAtUtc: "2026-12-20T10:00:00Z",
};
let items;
let write;

beforeEach(() => {
  vi.mocked(notify).mockReset();
  items = [item];
  write = () => Response.json(item);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) =>
      method === "GET" ? Response.json({ items, totalPages: 3 }) : write(),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(props) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <NotificationList accountId={accountId} page={1} unreadOnly={false} {...props} />
    </QueryClientProvider>,
  );
}
const writes = () => fetch.mock.calls.filter(([, { method }]) => method !== "GET");

it("keeps links inside the website", () => {
  const href = (change) =>
    mapNotificationPage({ items: [{ ...item, ...change }], totalPages: 1 }).items[0].href;
  expect(href({})).toBe(`/orders/${orderId}`);
  expect(href({ orderId: null, targetUrl: "/products" })).toBe("/products");
  for (const targetUrl of ["//evil.example", "https://evil.example", "/a?b", "/..", null]) {
    expect(href({ orderId: null, targetUrl })).toBeNull();
  }
  expect(() => mapNotificationPage({ items: [{ ...item, isRead: 1 }], totalPages: 1 })).toThrow(
    TypeError,
  );
});

it("filters and pages through the URL", async () => {
  show({ page: 2, unreadOnly: true });
  expect(await screen.findByRole("link", { name: "Trang tiếp theo" })).toHaveAttribute(
    "href",
    "/notifications?unread=1&page=3",
  );
  expect(screen.getByRole("link", { name: "Chưa đọc" })).toHaveAttribute("aria-current", "page");
  expect(fetch.mock.calls[0][0]).toBe(
    "/api/private/notifications.list?page=2&pageSize=10&isRead=false",
  );
});

it("marks one or all notifications as read", async () => {
  show();
  const one = await screen.findByRole("button", { name: /^Đánh dấu đã đọc/ });
  items = [{ ...item, isRead: true }];
  fireEvent.click(one);
  await waitFor(() => {
    expect(one).not.toBeInTheDocument();
  });
  expect(writes()[0][0]).toBe(`/api/private/notifications.markRead/${item.notificationId}`);
  expect(screen.getByRole("button", { name: "Đánh dấu tất cả đã đọc" })).toBeDisabled();
});

it("reports a failed change and keeps the notification unread", async () => {
  write = () => Response.json({ status: 502, code: "BACKEND_UNAVAILABLE" }, { status: 502 });
  show();
  await screen.findByRole("button", { name: /^Đánh dấu đã đọc/ });
  fireEvent.click(screen.getByRole("button", { name: "Đánh dấu tất cả đã đọc" }));
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("error", expect.any(String));
  });
  expect(writes()[0][0]).toBe("/api/private/notifications.markAllRead");
  expect(screen.getByRole("button", { name: /^Đánh dấu đã đọc/ })).toBeInTheDocument();
});
