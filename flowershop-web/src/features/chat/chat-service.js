import { isCount, mapPage } from "@/lib/api/page-dto";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";

export const CONVERSATION_PAGE_SIZE = 20;
const MESSAGE_PAGE_SIZE = 20;

function mapMessage(value) {
  if (
    !isRecord(value) ||
    !isGuid(value.messageId) ||
    !isNonBlankString(value.content) ||
    typeof value.fromShop !== "boolean" ||
    typeof value.isRead !== "boolean"
  ) {
    throw new TypeError("Invalid chat message from the API");
  }
  parseApiDateTime(value.createdAtUtc);
  return Object.freeze({
    id: value.messageId,
    content: value.content,
    fromShop: value.fromShop,
    isRead: value.isRead,
    createdAt: value.createdAtUtc,
  });
}

function mapConversation(value) {
  if (!isRecord(value) || !isGuid(value.customerId) || !isCount(value.unreadCount)) {
    throw new TypeError("Invalid conversation from the API");
  }
  return Object.freeze({
    customerId: value.customerId,
    name: String(value.customerName),
    email: String(value.customerEmail),
    lastMessage: mapMessage(value.lastMessage),
    unreadCount: value.unreadCount,
  });
}

export function mapUnread(value) {
  if (!isCount(value?.messageCount) || !isCount(value.customerCount)) {
    throw new TypeError("Invalid unread messages from the API");
  }
  return Object.freeze({
    messageCount: value.messageCount,
    customerCount: value.customerCount,
    latest: value.latestMessage
      ? Object.freeze({
          ...mapMessage(value.latestMessage),
          customerId: value.customerId,
          customerName: String(value.customerName),
        })
      : null,
  });
}

// The shop has one conversation for each customer. Without a customerId, the signed-in customer
// reads and writes their own.
const scope = (customerId) =>
  customerId ? { prefix: "adminChat", params: { customerId } } : { prefix: "chat" };

export function chatKey(accountId) {
  return privateQueryKey(accountId, "chat");
}

export function getUnreadQueryOptions(accountId, role) {
  return {
    queryKey: [...chatKey(accountId), "unread"],
    queryFn: async ({ signal }) =>
      mapUnread(
        await requestPrivateApi(role === "Admin" ? "adminChat.unread" : "chat.unread", {
          accountId,
          signal,
        }),
      ),
  };
}

export function getConversationsQueryOptions(accountId, { page = 1, customerId } = {}) {
  return {
    queryKey: [...chatKey(accountId), "conversations", page, customerId ?? null],
    queryFn: async ({ signal }) =>
      mapPage(
        await requestPrivateApi("adminChat.conversations", {
          accountId,
          query: { page, pageSize: CONVERSATION_PAGE_SIZE, ...(customerId && { customerId }) },
          signal,
        }),
        mapConversation,
      ),
  };
}

// Page 1 holds the newest messages; each next page is older.
export function getMessagesQueryOptions(accountId, customerId) {
  const { prefix, params } = scope(customerId);
  return {
    queryKey: [...chatKey(accountId), "messages", customerId ?? null],
    queryFn: async ({ pageParam, signal }) =>
      mapPage(
        await requestPrivateApi(`${prefix}.messages`, {
          accountId,
          params,
          query: { page: pageParam, pageSize: MESSAGE_PAGE_SIZE },
          signal,
        }),
        mapMessage,
      ),
    initialPageParam: 1,
    getNextPageParam: (last, _pages, page) => (page < last.totalPages ? page + 1 : undefined),
  };
}

export async function sendMessage(accountId, { customerId, content }) {
  const { prefix, params } = scope(customerId);
  await requestPrivateApi(`${prefix}.send`, { accountId, params, body: { content } });
}

export async function markMessagesRead(accountId, customerId) {
  const { prefix, params } = scope(customerId);
  await requestPrivateApi(`${prefix}.markRead`, { accountId, params });
}
