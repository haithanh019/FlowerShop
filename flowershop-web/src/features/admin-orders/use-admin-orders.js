"use client";

import { useQuery } from "@tanstack/react-query";
import {
  adminOrdersKey,
  changeOrder,
  getAdminOrderQueryOptions,
  getAdminOrdersQueryOptions,
  getOrderCountQueryOptions,
  getRevenueQueryOptions,
} from "@/features/admin-orders/admin-order-service";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";

export function useAdminOrders(accountId, criteria) {
  const query = useQuery(getAdminOrdersQueryOptions(accountId, criteria));
  useSessionRecovery(query.error);
  return query;
}

export function useOrderCount(accountId, filter) {
  const query = useQuery(getOrderCountQueryOptions(accountId, filter));
  useSessionRecovery(query.error);
  return query;
}

export function useRevenue(accountId) {
  const query = useQuery(getRevenueQueryOptions(accountId));
  useSessionRecovery(query.error);
  return query;
}

export function useAdminOrder(accountId, orderId) {
  const query = useQuery(getAdminOrderQueryOptions(accountId, orderId));
  useSessionRecovery(query.error);
  return query;
}

export function useChangeOrder(accountId) {
  return usePrivateMutation(accountId, "adminOrders.change", {
    mutationFn: changeOrder,
    refreshKeys: [adminOrdersKey(accountId)],
  });
}
