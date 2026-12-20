import { inspectFixtureToken } from "./auth-fixture.mjs";

// In memory for one Playwright run. Only notifications.spec.js may change it.
const items = [1, 2, 3].map((number) => ({
  notificationId: `90000000-0000-4000-8000-00000000000${number}`,
  type: 1,
  title: `Thông báo số ${number}`,
  content: "Đơn hàng FS-TEST đã được tạo thành công.",
  targetUrl: null,
  orderId: null,
  eventKind: null,
  isRead: false,
  readAtUtc: null,
  createdAtUtc: "2026-12-20T10:08:39Z",
}));

export function handleNotificationFixture(request, response, url) {
  function send(status, data) {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(data));
  }
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const { status } = inspectFixtureToken(token, "Customer");
  if (status !== 200) return send(status, {});
  const unread = items.filter(({ isRead }) => !isRead);
  if (url.pathname.endsWith("/unread-count")) return send(200, { unreadCount: unread.length });
  if (request.method === "GET") {
    return send(200, {
      items: url.searchParams.get("isRead") === "false" ? unread : items,
      totalPages: 1,
    });
  }
  const id = url.pathname.split("/")[3];
  const targets = id === "read-all" ? unread : items.filter((item) => item.notificationId === id);
  for (const item of targets) item.isRead = true;
  return send(200, id === "read-all" ? { markedCount: targets.length } : targets[0]);
}
