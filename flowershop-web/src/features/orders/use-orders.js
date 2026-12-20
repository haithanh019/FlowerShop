"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PAYMENT_STATUS } from "@/constants/enums";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { notificationsKey } from "@/features/notifications/notification-service";
import {
  cancelOrder,
  getOrderQueryOptions,
  getOrdersQueryOptions,
  openPayment,
  ordersKey,
  refreshPayment,
} from "@/features/orders/order-service";
import { privateQueryKey } from "@/lib/query/private-cache";

const PAYMENT_CHECK_MS = 10000;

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

// Looks for the money while the page is open, and shows the order again once its payment changed.
export function usePaymentCheck(accountId, orderId) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: [...privateQueryKey(accountId, "order-payment"), orderId],
    queryFn: async ({ signal }) => {
      const status = await refreshPayment(accountId, orderId, signal);
      if (status !== PAYMENT_STATUS.Pending) {
        void client.invalidateQueries({ queryKey: ordersKey(accountId) });
        void client.invalidateQueries({ queryKey: notificationsKey(accountId) });
      }
      return status;
    },
    staleTime: 0,
    refetchInterval: ({ state }) =>
      state.data === undefined || state.data === PAYMENT_STATUS.Pending ? PAYMENT_CHECK_MS : false,
  });
  useSessionRecovery(query.error);
  return query;
}

export function useOpenPayment(accountId) {
  return usePrivateMutation(accountId, "orders.openPayment", {
    mutationFn: openPayment,
    refreshKeys: [ordersKey(accountId)],
  });
}

export function useCancelOrder(accountId) {
  return usePrivateMutation(accountId, "orders.cancel", {
    mutationFn: cancelOrder,
    refreshKeys: [ordersKey(accountId), notificationsKey(accountId)],
  });
}
