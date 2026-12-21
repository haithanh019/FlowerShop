"use client";

import { useQuery } from "@tanstack/react-query";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import {
  getNotificationsQueryOptions,
  markNotificationsRead,
  notificationsKey,
} from "@/features/notifications/notification-service";

export function useNotifications(accountId, filter, options) {
  const query = useQuery({ ...getNotificationsQueryOptions(accountId, filter), ...options });
  useSessionRecovery(query.error);
  return query;
}

export function useMarkRead(accountId) {
  return usePrivateMutation(accountId, "notifications.read", {
    mutationFn: markNotificationsRead,
    refreshKeys: [notificationsKey(accountId)],
  });
}
