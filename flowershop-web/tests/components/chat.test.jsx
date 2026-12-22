import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AskShopButton from "@/features/chat/ask-shop-button";
import ChatAlerts from "@/features/chat/chat-alerts";
import ChatButton from "@/features/chat/chat-button";
import ChatDock from "@/features/chat/chat-dock";
import { closeChat, getChatPanel, openChat } from "@/features/chat/chat-panel-state";
import { isNewAlert } from "@/features/chat/chat-seen";
import ChatThread from "@/features/chat/chat-thread";
import ConversationList from "@/features/chat/conversation-list";
import { createQueryClient } from "@/lib/query/query-client";
import { closeNotice, notify } from "@/lib/ui/notify";

const customerId = "10000000-0000-4000-8000-000000000001";
const push = vi.fn();
const router = { push };
let session;
let status;
vi.mock("@/providers/auth-provider", () => ({
  useAuth: () => ({ session, status, refreshSession: vi.fn() }),
}));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn(), closeNotice: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: vi.fn(), useRouter: () => router }));

class FakeEventSource {
  static CLOSED = 2;
  static opened = [];
  readyState = 1;
  constructor(url) {
    this.url = url;
    FakeEventSource.opened.push(this);
  }
  close() {
    this.readyState = FakeEventSource.CLOSED;
  }
}

const message = (number, change) => ({
  messageId: `95000000-0000-4000-8000-00000000000${number}`,
  fromShop: false,
  content: `Tin số ${number}`,
  isRead: false,
  createdAtUtc: `2026-12-21T07:00:0${number}Z`,
  ...change,
});
let answers;
let account = 0;

beforeEach(() => {
  // A new account each time, because the announced time is kept for the whole page.
  account += 1;
  session = { accountId: `20000000-0000-4000-8000-00000000000${account}`, role: "Admin" };
  status = "authenticated";
  FakeEventSource.opened = [];
  vi.stubGlobal("EventSource", FakeEventSource);
  vi.mocked(usePathname).mockReturnValue("/admin/orders");
  vi.mocked(notify).mockReset();
  vi.mocked(closeNotice).mockReset();
  push.mockReset();
  answers = {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) => {
      const key = path.split("/")[3].split("?")[0];
      return method === "GET" ? Response.json(answers[key]) : (answers[key] ?? Response.json({}));
    }),
  );
});

afterEach(() => {
  act(() => closeChat());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const unread = (messageCount, customerCount, latest) => ({
  messageCount,
  customerCount,
  customerId: latest ? customerId : null,
  customerName: latest ? "Lan" : null,
  latestMessage: latest ?? null,
});

function show(children) {
  render(<QueryClientProvider client={createQueryClient()}>{children}</QueryClientProvider>);
}
const signal = (data = "changed") =>
  act(async () => {
    FakeEventSource.opened.at(-1).onmessage({ data });
  });
const writes = (key) =>
  fetch.mock.calls.filter(([path, { method }]) => method !== "GET" && path.includes(key));

it("counts all unread messages in one popup of the shop", async () => {
  answers["adminChat.unread"] = unread(1, 1, message(1));
  show(<ChatAlerts />);
  await waitFor(() => {
    expect(notify).toHaveBeenCalledTimes(1);
  });
  expect(notify).toHaveBeenLastCalledWith(
    "info",
    "Bạn có 1 tin nhắn mới",
    expect.objectContaining({ id: "chat", description: "Lan: Tin số 1" }),
  );
  notify.mock.lastCall[2].action.onClick();
  expect(getChatPanel()).toMatchObject({ open: true, customerId });
  closeChat();

  answers["adminChat.unread"] = unread(3, 2, message(3));
  await signal();
  await waitFor(() => {
    expect(notify).toHaveBeenCalledTimes(2);
  });
  expect(notify).toHaveBeenLastCalledWith(
    "info",
    "Bạn có 3 tin nhắn mới",
    expect.objectContaining({ description: "Từ 2 khách hàng. Mới nhất – Lan: Tin số 3" }),
  );
  notify.mock.lastCall[2].action.onClick();
  expect(getChatPanel()).toMatchObject({ open: true, customerId: null });
  expect(push).not.toHaveBeenCalled();
  closeChat();

  // One was read elsewhere: an older message is now the latest, which is not news.
  answers["adminChat.unread"] = unread(2, 1, message(2));
  await signal();
  answers["adminChat.unread"] = unread(0, 0);
  await signal();
  await waitFor(() => {
    expect(closeNotice).toHaveBeenCalledWith("chat");
  });
  expect(notify).toHaveBeenCalledTimes(2);
});

it("tells the customer about an answer, except in the open conversation", async () => {
  session.role = "Customer";
  openChat();
  answers["chat.unread"] = unread(1, 1, message(1, { fromShop: true }));
  show(<ChatAlerts />);
  await signal();
  expect(notify).not.toHaveBeenCalled();

  closeChat();
  answers["chat.unread"] = unread(2, 1, message(2, { fromShop: true }));
  await signal();
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith(
      "info",
      "Bạn có 2 tin nhắn mới từ cửa hàng",
      expect.objectContaining({ description: "Tin số 2" }),
    );
  });
});

it("announces a message once per account and tab", () => {
  const time = "2026-12-21T07:00:01Z";
  const id = session.accountId;
  expect(isNewAlert(id, time)).toBe(true);
  expect(isNewAlert(id, time)).toBe(false);
  expect(isNewAlert(customerId, time)).toBe(true);
  expect(isNewAlert(id, "2026-12-21T07:00:02Z")).toBe(true);
});

it("reads only on a change and opens the connection again after an error answer", async () => {
  answers["adminChat.unread"] = unread(0, 0);
  show(<ChatAlerts />);
  await waitFor(() => {
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  await signal("idle");
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.useFakeTimers();
  const [first] = FakeEventSource.opened;
  first.onerror();
  vi.advanceTimersByTime(20_000);
  expect(FakeEventSource.opened).toHaveLength(1);
  first.close();
  first.onerror();
  vi.advanceTimersByTime(10_000);
  expect(FakeEventSource.opened).toHaveLength(2);
});

it("closes the connection while the page is hidden", () => {
  answers["adminChat.unread"] = unread(0, 0);
  const visibility = vi.spyOn(document, "visibilityState", "get");
  show(<ChatAlerts />);
  visibility.mockReturnValue("hidden");
  fireEvent(document, new Event("visibilitychange"));
  expect(FakeEventSource.opened[0].readyState).toBe(FakeEventSource.CLOSED);
  visibility.mockReturnValue("visible");
  fireEvent(document, new Event("visibilitychange"));
  expect(FakeEventSource.opened).toHaveLength(2);
  visibility.mockRestore();
});

it("shows the oldest message first and marks what the other side wrote as read", async () => {
  answers["adminChat.messages"] = {
    items: [message(3), message(2, { fromShop: true }), message(1, { isRead: true })],
    totalPages: 2,
  };
  show(<ChatThread accountId={session.accountId} customerId={customerId} />);
  const items = await screen.findAllByRole("listitem");
  expect(items.map((item) => item.querySelector("p").textContent)).toEqual([
    "Tin số 1",
    "Tin số 2",
    "Tin số 3",
  ]);
  expect(items[1]).toHaveTextContent("Bạn:");
  await waitFor(() => {
    expect(writes("adminChat.markRead")).toHaveLength(1);
  });

  answers["adminChat.messages"] = { items: [message(3), message(1)], totalPages: 2 };
  fireEvent.click(screen.getByRole("button", { name: "Xem tin nhắn cũ hơn" }));
  await waitFor(() => {
    expect(fetch.mock.calls.some(([path]) => path.includes("page=2"))).toBe(true);
  });
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: "Xem tin nhắn cũ hơn" })).not.toBeInTheDocument();
  });
  expect(screen.getAllByText("Tin số 3")).toHaveLength(1);
});

it("sends with Enter, keeps Shift+Enter for a new line and keeps the text after a failure", async () => {
  answers["chat.messages"] = { items: [], totalPages: 0 };
  show(<ChatThread accountId={session.accountId} />);
  const field = await screen.findByLabelText("Nội dung tin nhắn");
  fireEvent.keyDown(field, { key: "Enter" });
  expect(await screen.findByText("Vui lòng nhập tin nhắn.")).toBeInTheDocument();

  fireEvent.change(field, { target: { value: "  Shop ơi  " } });
  fireEvent.keyDown(field, { key: "Enter", shiftKey: true });
  fireEvent.keyDown(field, { key: "Enter", isComposing: true });
  expect(writes("chat.send")).toHaveLength(0);
  answers["chat.send"] = Response.json({ status: 429 }, { status: 429 });
  fireEvent.keyDown(field, { key: "Enter" });
  expect(await screen.findByText(/quá nhiều yêu cầu/)).toBeInTheDocument();
  expect(field).toHaveValue("  Shop ơi  ");

  answers["chat.send"] = Response.json(message(1), { status: 201 });
  fireEvent.click(screen.getByRole("button", { name: "Gửi" }));
  await waitFor(() => {
    expect(field).toHaveValue("");
  });
  expect(JSON.parse(writes("chat.send").at(-1)[1].body)).toEqual({ content: "Shop ơi" });
});

it("lists conversations with their unread messages", async () => {
  answers["adminChat.conversations"] = {
    items: [
      {
        customerId,
        customerName: "Lan",
        customerEmail: "lan@example.test",
        lastMessage: message(1, { fromShop: true }),
        unreadCount: 2,
      },
    ],
    totalPages: 2,
  };
  show(<ConversationList accountId={session.accountId} />);
  expect(await screen.findByRole("link", { name: "Lan" })).toHaveAttribute(
    "href",
    `/admin/messages/${customerId}`,
  );
  expect(screen.getByText("2 tin mới")).toBeInTheDocument();
  expect(screen.getByText("Bạn: Tin số 1")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Trang tiếp theo" })).toHaveAttribute(
    "href",
    "/admin/messages?page=2",
  );
});

it("opens the page of the conversation from a popup on the message pages", async () => {
  vi.mocked(usePathname).mockReturnValue("/admin/messages");
  answers["adminChat.unread"] = unread(1, 1, message(1));
  show(<ChatAlerts />);
  await waitFor(() => {
    expect(notify).toHaveBeenCalledTimes(1);
  });
  notify.mock.lastCall[2].action.onClick();
  expect(push).toHaveBeenLastCalledWith(`/admin/messages/${customerId}`);
  expect(getChatPanel().open).toBe(false);
});

function Chat() {
  return (
    <>
      <ChatButton />
      <ChatDock />
    </>
  );
}
const button = (name) => screen.findByRole("button", { name });

it("opens the customer's chat in place and gives the focus back", async () => {
  session.role = "Customer";
  answers["chat.unread"] = unread(2, 1, message(2, { fromShop: true }));
  answers["chat.messages"] = { items: [message(2, { fromShop: true })], totalPages: 1 };
  show(<Chat />);
  const opener = await button(/^Nhắn tiệm, 2 tin mới/);
  opener.focus();
  fireEvent.click(opener);
  const panel = screen.getByRole("dialog", { name: "Nhắn tiệm" });
  expect(panel).toHaveFocus();
  expect(await screen.findByText("Tin số 2")).toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  fireEvent.keyDown(panel, { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(await button(/^Nhắn tiệm/)).toHaveFocus();
});

it("lets the shop choose a customer in the panel or go to the message page", async () => {
  answers["adminChat.unread"] = unread(0, 0);
  answers["adminChat.messages"] = { items: [message(1, { isRead: true })], totalPages: 1 };
  answers["adminChat.conversations"] = {
    items: [
      {
        customerId,
        customerName: "Lan",
        customerEmail: "lan@example.test",
        lastMessage: message(1),
        unreadCount: 0,
      },
    ],
    totalPages: 1,
  };
  show(<Chat />);
  fireEvent.click(await button("Tin nhắn"));
  const page = () => screen.getByRole("link", { name: "Mở trang Tin nhắn" });
  expect(page()).toHaveAttribute("href", "/admin/messages");
  fireEvent.click(await screen.findByRole("button", { name: "Lan" }));
  expect(await screen.findByRole("dialog", { name: "Lan" })).toBeInTheDocument();
  expect(page()).toHaveAttribute("href", `/admin/messages/${customerId}`);

  // Closed and opened again: the same conversation, then back to the list.
  fireEvent.click(screen.getByRole("button", { name: "Đóng tin nhắn" }));
  fireEvent.click(await button("Tin nhắn"));
  fireEvent.click(screen.getByRole("button", { name: "Tất cả cuộc trò chuyện" }));
  expect(await screen.findByRole("button", { name: "Lan" })).toBeInTheDocument();
});

it("asks a guest to sign in and to come back to the same page", async () => {
  session = null;
  status = "guest";
  vi.mocked(usePathname).mockReturnValue("/products/hoa-hong");
  show(<Chat />);
  fireEvent.click(await button("Nhắn tiệm"));
  expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
    "href",
    "/login?next=%2Fproducts%2Fhoa-hong",
  );
  expect(fetch).not.toHaveBeenCalled();
});

it("is not on the message pages of the shop", () => {
  vi.mocked(usePathname).mockReturnValue(`/admin/messages/${customerId}`);
  show(<Chat />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

const field = () => screen.getByLabelText("Nội dung tin nhắn");

it("gives the focus to the chat button when the control that opened the chat is gone", async () => {
  session.role = "Customer";
  answers["chat.unread"] = unread(0, 0);
  answers["chat.messages"] = { items: [], totalPages: 0 };
  const page = (link) => (
    <QueryClientProvider client={createQueryClient()}>
      {link && <AskShopButton text="Hỏi: ">Hỏi shop</AskShopButton>}
      <Chat />
    </QueryClientProvider>
  );
  const { rerender } = render(page(true));
  const opener = await button("Hỏi shop");
  opener.focus();
  fireEvent.click(opener);
  rerender(page(false));
  fireEvent.click(await button("Đóng tin nhắn"));
  expect(await button("Nhắn tiệm")).toHaveFocus();
});

it("starts a question from a page and keeps unsent text after closing", async () => {
  session.role = "Customer";
  answers["chat.unread"] = unread(0, 0);
  answers["chat.messages"] = { items: [], totalPages: 0 };
  show(
    <>
      <AskShopButton text="Hỏi về hoa hồng: ">Hỏi shop</AskShopButton>
      <Chat />
    </>,
  );
  fireEvent.click(await button("Hỏi shop"));
  expect(field()).toHaveValue("Hỏi về hoa hồng: ");
  fireEvent.change(field(), { target: { value: "Hỏi về hoa hồng: còn không?" } });
  fireEvent.click(await button("Đóng tin nhắn"));
  fireEvent.click(await button("Nhắn tiệm"));
  expect(field()).toHaveValue("Hỏi về hoa hồng: còn không?");
  // The same subject again adds nothing.
  fireEvent.click(await button("Hỏi shop"));
  expect(field()).toHaveValue("Hỏi về hoa hồng: còn không?");

  answers["chat.send"] = Response.json(message(1), { status: 201 });
  fireEvent.click(await button("Gửi"));
  await waitFor(() => {
    expect(field()).toHaveValue("");
  });
  fireEvent.click(await button("Đóng tin nhắn"));
  fireEvent.click(await button("Nhắn tiệm"));
  expect(field()).toHaveValue("");
});

it("opens again after signing in with the question of the guest", async () => {
  const customer = { ...session, role: "Customer" };
  session = null;
  status = "guest";
  const guest = render(
    <QueryClientProvider client={createQueryClient()}>
      <AskShopButton text="Hỏi về hoa lan: ">Hỏi shop</AskShopButton>
      <Chat />
    </QueryClientProvider>,
  );
  fireEvent.click(await button("Hỏi shop"));
  fireEvent.click(screen.getByRole("link", { name: "Đăng nhập" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  guest.unmount();

  session = customer;
  status = "authenticated";
  answers["chat.unread"] = unread(0, 0);
  answers["chat.messages"] = { items: [], totalPages: 0 };
  show(<Chat />);
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(field()).toHaveValue("Hỏi về hoa lan: ");
});
