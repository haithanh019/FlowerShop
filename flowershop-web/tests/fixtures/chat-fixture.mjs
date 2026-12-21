import { Buffer } from "node:buffer";
import { inspectFixtureToken } from "./auth-fixture.mjs";

// One customer and the shop, in memory for one Playwright run. Only chat.spec.js may change it.
const customer = {
  customerId: "10000000-0000-4000-8000-000000000001",
  customerName: "Khách Thử Nghiệm",
  customerEmail: "customer@example.test",
};
const messages = [];
const listeners = new Set();

function openEvents(response) {
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  response.write("data: changed\n\n");
  listeners.add(response);
  response.on("close", () => listeners.delete(response));
}

export async function handleChatFixture(request, response, url) {
  const isShop = url.pathname.startsWith("/api/admin/");
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const { status } = inspectFixtureToken(token, isShop ? "Admin" : "Customer");
  const action = url.pathname.split("/").at(-1);
  if (status === 200 && action === "events") return openEvents(response);

  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  function send(code, data) {
    response.writeHead(code, { "Content-Type": "application/json" });
    response.end(JSON.stringify(data));
  }
  if (status !== 200) return send(status, {});
  const page = (items) => send(200, { items, totalPages: items.length ? 1 : 0 });
  const unread = messages.filter((item) => item.fromShop !== isShop && !item.isRead);

  if (request.method === "POST") {
    const message = {
      messageId: `95000000-0000-4000-8000-${String(messages.length + 1).padStart(12, "0")}`,
      fromShop: isShop,
      content: JSON.parse(Buffer.concat(chunks).toString("utf8")).content,
      isRead: false,
      createdAtUtc: new Date().toISOString(),
    };
    messages.unshift(message);
    for (const listener of listeners) listener.write("data: changed\n\n");
    return send(201, message);
  }
  if (action === "read") {
    for (const item of unread) item.isRead = true;
    return send(200, { markedCount: unread.length });
  }
  if (action === "unread") {
    return send(200, {
      messageCount: unread.length,
      customerCount: Math.min(unread.length, 1),
      ...(unread.length ? customer : {}),
      latestMessage: unread[0] ?? null,
    });
  }
  if (action === "conversations") {
    const row = { ...customer, lastMessage: messages[0], unreadCount: unread.length };
    return page(messages.length ? [row] : []);
  }
  return page(messages);
}
