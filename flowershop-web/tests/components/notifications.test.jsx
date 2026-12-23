import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import NotificationBell from "@/features/notifications/notification-bell";
import NotificationList from "@/features/notifications/notification-list";
import { mapNotification } from "@/features/notifications/notification-service";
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
      method === "GET"
        ? Response.json(
            path.includes("unreadCount")
              ? { unreadCount: items.filter(({ isRead }) => !isRead).length }
              : { items, totalPages: 3 },
          )
        : write(),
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
  const href = (change) => mapNotification({ ...item, ...change }).href;
  expect(href({})).toBe(`/orders/${orderId}`);
  expect(href({ orderId: null, targetUrl: "/products" })).toBe("/products");
  for (const targetUrl of ["//evil.example", "https://evil.example", "/a?b", "/..", null]) {
    expect(href({ orderId: null, targetUrl })).toBeNull();
  }
  expect(() => mapNotification({ ...item, isRead: 1 })).toThrow(TypeError);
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

it("groups the steps of one order and marks them with one button", async () => {
  const older = {
    ...item,
    notificationId: "90000000-0000-4000-8000-000000000009",
    title: "Đặt hàng thành công",
  };
  items = [item, older];
  show();
  const steps = await screen.findByRole("list", { name: "Các bước trước của đơn này" });
  expect(steps).toHaveTextContent("Đặt hàng thành công");
  fireEvent.click(screen.getByRole("button", { name: /^Đánh dấu đã đọc/ }));
  await waitFor(() => {
    expect(writes().map(([path]) => path)).toEqual(
      [item, older].map(
        ({ notificationId }) => `/api/private/notifications.markRead/${notificationId}`,
      ),
    );
  });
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

function showBell() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <NotificationBell accountId={accountId} />
    </QueryClientProvider>,
  );
  const details = screen.getByText("Thông báo", { selector: "summary *" }).closest("details");
  const lists = () => fetch.mock.calls.filter(([path]) => path.includes("notifications.list"));
  return { details, lists };
}

it("reads the newest notifications only when the bell is opened", async () => {
  const { details, lists } = showBell();
  await screen.findByText(/chưa đọc/);
  expect(lists()).toHaveLength(0);
  details.open = true;
  const link = await screen.findByRole("link", { name: new RegExp(item.title) });
  expect(link).toHaveAttribute("href", `/orders/${orderId}`);
  expect(lists()).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Xem tất cả thông báo" })).toHaveAttribute(
    "href",
    "/notifications",
  );

  link.addEventListener("click", (event) => event.preventDefault());
  fireEvent.click(link);
  expect(details).not.toHaveAttribute("open");
  await waitFor(() => {
    expect(writes()[0]?.[0]).toBe(`/api/private/notifications.markRead/${item.notificationId}`);
  });
});

it("marks everything as read from the bell and stays open", async () => {
  write = () => {
    items = [{ ...item, isRead: true }];
    return new Response(null, { status: 204 });
  };
  const { details } = showBell();
  details.open = true;
  await screen.findByText(item.title);
  const all = screen.getByRole("button", { name: "Đánh dấu tất cả đã đọc" });
  fireEvent.click(all);
  await waitFor(() => {
    expect(screen.queryByText(/chưa đọc/i)).not.toBeInTheDocument();
  });
  expect(all).toBeDisabled();
  expect(details).toHaveAttribute("open");
});
