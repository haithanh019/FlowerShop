"use client";

import { useQuery } from "@tanstack/react-query";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { getCartQueryOptions } from "@/features/cart/cart-service";
import {
  getQuoteQueryOptions,
  getVouchersQueryOptions,
  placeOrder,
  requestQuote,
} from "@/features/checkout/checkout-service";
import { notificationsKey } from "@/features/notifications/notification-service";
import { ordersKey } from "@/features/orders/order-service";

export function useVouchers(accountId) {
  const query = useQuery(getVouchersQueryOptions(accountId));
  useSessionRecovery(query.error);
  return query;
}

export function useQuote(accountId, subtotal, enabled) {
  const query = useQuery({ ...getQuoteQueryOptions(accountId, subtotal), enabled });
  useSessionRecovery(query.error);
  return query;
}

// The cart is read again because a refused voucher often means that the cart has changed.
export function usePreviewVoucher(accountId) {
  return usePrivateMutation(accountId, "orders.quote", {
    mutationFn: (account, voucherCode) => requestQuote(account, voucherCode),
    refreshKeys: [getCartQueryOptions(accountId).queryKey],
  });
}

export function usePlaceOrder(accountId) {
  return usePrivateMutation(accountId, "orders.checkout", {
    mutationFn: placeOrder,
    refreshKeys: [
      getCartQueryOptions(accountId).queryKey,
      getVouchersQueryOptions(accountId).queryKey,
      ordersKey(accountId),
      notificationsKey(accountId),
    ],
  });
}
