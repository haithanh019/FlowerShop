"use client";

import { useQuery } from "@tanstack/react-query";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import {
  addCartItem,
  getCartQueryOptions,
  removeCartItem,
  updateCartItem,
} from "@/features/cart/cart-service";

export function useCart(accountId) {
  const query = useQuery(getCartQueryOptions(accountId));
  useSessionRecovery(query.error);
  return query;
}

function useCartMutation(accountId, name, mutationFn) {
  const refreshKeys = [getCartQueryOptions(accountId).queryKey];
  return usePrivateMutation(accountId, name, { mutationFn, refreshKeys });
}

export function useAddCartItem(accountId) {
  return useCartMutation(accountId, "cart.addItem", addCartItem);
}

export function useUpdateCartItem(accountId) {
  return useCartMutation(accountId, "cart.updateItem", updateCartItem);
}

export function useRemoveCartItem(accountId) {
  return useCartMutation(accountId, "cart.removeItem", removeCartItem);
}
