import { isCount, mapPage } from "@/lib/api/page-dto";
import { requestPrivateApi } from "@/lib/api/private-client";
import { detailPath } from "@/lib/auth/route-access";
import { isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";
import { shortenOrderCodes } from "@/utils/order-code";

const NOTIFICATION_PAGE_SIZE = 10;

// Links stay inside this website. Anything else is shown as text only.
function mapTarget({ orderId, targetUrl }) {
  if (isGuid(orderId)) return detailPath("/orders", orderId);
  return typeof targetUrl === "string" && /^\/(?:[\w-]+(?:\/[\w-]+)*)?$/.test(targetUrl)
    ? targetUrl
    : null;
}

export function mapNotification(value) {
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
    type: value.type,
    orderId: isGuid(value.orderId) ? value.orderId : null,
    title: value.title,
    content: shortenOrderCodes(value.content),
    href: mapTarget(value),
    isRead: value.isRead,
    createdAt: value.createdAtUtc,
  });
}

// The steps of one order belong together, at the place of the newest one.
export function groupByOrder(items) {
  const groups = new Map();
  for (const item of items) {
    const key = item.orderId ?? item.id;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

export function notificationsKey(accountId) {
  return privateQueryKey(accountId, "notifications");
}

export function getNotificationsQueryOptions(accountId, { page, unreadOnly }) {
  return {
    queryKey: [...notificationsKey(accountId), "list", unreadOnly, page],
    queryFn: async ({ signal }) =>
      mapPage(
        await requestPrivateApi("notifications.list", {
          accountId,
          query: { page, pageSize: NOTIFICATION_PAGE_SIZE, ...(unreadOnly && { isRead: false }) },
          signal,
        }),
        mapNotification,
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
