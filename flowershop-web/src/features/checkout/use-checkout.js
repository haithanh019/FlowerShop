"use client";

import { useQuery } from "@tanstack/react-query";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { getCartQueryOptions } from "@/features/cart/cart-service";
import {
  getVouchersQueryOptions,
  placeOrder,
  previewVoucher,
} from "@/features/checkout/checkout-service";

export function useVouchers(accountId) {
  const query = useQuery(getVouchersQueryOptions(accountId));
  useSessionRecovery(query.error);
  return query;
}

// The cart is read again because a refused voucher often means that the cart has changed.
export function usePreviewVoucher(accountId) {
  const refreshKey = getCartQueryOptions(accountId).queryKey;
  return usePrivateMutation(accountId, "vouchers.preview", {
    mutationFn: previewVoucher,
    refreshKey,
  });
}

export function usePlaceOrder(accountId) {
  const refreshKey = getCartQueryOptions(accountId).queryKey;
  return usePrivateMutation(accountId, "orders.checkout", { mutationFn: placeOrder, refreshKey });
}
