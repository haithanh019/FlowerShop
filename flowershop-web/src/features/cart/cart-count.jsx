"use client";

import { useQuery } from "@tanstack/react-query";
import { getCartQueryOptions } from "@/features/cart/cart-service";

// Secondary data on every page: a failure shows no number and never interrupts the page.
export default function CartCount({ accountId }) {
  const { data } = useQuery(getCartQueryOptions(accountId));
  if (!data?.totalQuantity) return null;
  return (
    <span className="min-w-5 rounded-full bg-accent px-1.5 py-0.5 text-center text-xs font-semibold text-on-accent">
      <span aria-hidden="true">{data.totalQuantity > 99 ? "99+" : data.totalQuantity}</span>
      <span className="sr-only">, {data.totalQuantity} sản phẩm</span>
    </span>
  );
}
