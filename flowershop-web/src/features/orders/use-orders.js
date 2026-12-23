"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { useAddCartItem } from "@/features/cart/use-cart";
import { privateQueryKey } from "@/lib/query/private-cache";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";

const PAYMENT_CHECK_MS = 10000;

export function useOrders(accountId, criteria) {
  const query = useQuery(getOrdersQueryOptions(accountId, criteria));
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

// Puts the products of an old order into the cart, one after the other, and opens the cart. The
// ones the shop refuses are named; after any other failure nothing more is sent.
export function useReorder(accountId) {
  const client = useQueryClient();
  const router = useRouter();
  const { mutateAsync } = useAddCartItem(accountId);
  const [busy, setBusy] = useState(false);

  async function addAll(orderId) {
    const { items } = await client.fetchQuery(getOrderQueryOptions(accountId, orderId));
    const missing = [];
    for (const { productId, productName, quantity } of items) {
      try {
        await mutateAsync({ productId, quantity });
      } catch (error) {
        if (![400, 404, 409].includes(error.status)) throw error;
        missing.push(productName);
      }
    }
    if (missing.length === items.length) {
      notify("error", "Các món trong đơn này đã ngừng bán hoặc không đủ hàng.");
      return;
    }
    if (missing.length) {
      notify("warning", "Có món chưa thêm được vào giỏ", {
        description: `Đã ngừng bán hoặc không đủ hàng: ${missing.join(", ")}.`,
      });
    } else notify("success", "Đã thêm các món của đơn vào giỏ hàng");
    router.push("/cart");
  }

  async function reorder(orderId) {
    if (busy) return;
    setBusy(true);
    try {
      await addAll(orderId);
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
  }

  return { reorder, busy };
}
