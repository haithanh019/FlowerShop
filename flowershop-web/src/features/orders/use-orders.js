"use client";

import { useQuery } from "@tanstack/react-query";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { notificationsKey } from "@/features/notifications/notification-service";
import {
  cancelOrder,
  getOrderQueryOptions,
  getOrdersQueryOptions,
  ordersKey,
} from "@/features/orders/order-service";

export function useOrders(accountId, page) {
  const query = useQuery(getOrdersQueryOptions(accountId, page));
  useSessionRecovery(query.error);
  return query;
}

export function useOrder(accountId, orderId) {
  const query = useQuery(getOrderQueryOptions(accountId, orderId));
  useSessionRecovery(query.error);
  return query;
}

export function useCancelOrder(accountId) {
  return usePrivateMutation(accountId, "orders.cancel", {
    mutationFn: cancelOrder,
    refreshKeys: [ordersKey(accountId), notificationsKey(accountId)],
  });
}
