import { requestPrivateApi } from "@/lib/api/private-client";
import { orderPath } from "@/lib/auth/route-access";
import { isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";

const NOTIFICATION_PAGE_SIZE = 10;
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

// Links stay inside this website. Anything else is shown as text only.
function mapTarget({ orderId, targetUrl }) {
  if (isGuid(orderId)) return orderPath(orderId);
  return typeof targetUrl === "string" && /^\/(?:[\w-]+(?:\/[\w-]+)*)?$/.test(targetUrl)
    ? targetUrl
    : null;
}

function mapNotification(value) {
  if (
    !isRecord(value) ||
    !isGuid(value.notificationId) ||
    !isNonBlankString(value.title) ||
    typeof value.content !== "string" ||
    typeof value.isRead !== "boolean"
  ) {
    throw new TypeError("Invalid notification from the API");
  }
  parseApiDateTime(value.createdAtUtc);
  return Object.freeze({
    id: value.notificationId,
    title: value.title,
    content: value.content,
    href: mapTarget(value),
    isRead: value.isRead,
    createdAt: value.createdAtUtc,
  });
}

export function mapNotificationPage(value) {
  if (!isRecord(value) || !Array.isArray(value.items) || !isCount(value.totalPages)) {
    throw new TypeError("Invalid notification list from the API");
  }
  return Object.freeze({
    items: Object.freeze(value.items.map(mapNotification)),
    totalPages: value.totalPages,
  });
}

export function notificationsKey(accountId) {
  return privateQueryKey(accountId, "notifications");
}

export function getNotificationsQueryOptions(accountId, { page, unreadOnly }) {
  return {
    queryKey: [...notificationsKey(accountId), "list", unreadOnly, page],
    queryFn: async ({ signal }) =>
      mapNotificationPage(
        await requestPrivateApi("notifications.list", {
          accountId,
          query: { page, pageSize: NOTIFICATION_PAGE_SIZE, ...(unreadOnly && { isRead: false }) },
          signal,
        }),
      ),
  };
}

export function getUnreadCountQueryOptions(accountId) {
  return {
    queryKey: [...notificationsKey(accountId), "unread-count"],
    queryFn: async ({ signal }) => {
      const value = await requestPrivateApi("notifications.unreadCount", { accountId, signal });
      if (!isCount(value?.unreadCount)) throw new TypeError("Invalid unread count from the API");
      return value.unreadCount;
    },
  };
}

// Without an id, every notification is marked as read.
export async function markNotificationsRead(accountId, notificationId) {
  if (notificationId) {
    await requestPrivateApi("notifications.markRead", { accountId, params: { notificationId } });
  } else {
    await requestPrivateApi("notifications.markAllRead", { accountId });
  }
}
