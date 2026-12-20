"use client";

import { useQuery } from "@tanstack/react-query";
import CountBadge from "@/components/common/count-badge";
import { getCartQueryOptions } from "@/features/cart/cart-service";

// Secondary data on every page: a failure shows no number and never interrupts the page.
export default function CartCount({ accountId }) {
  const { data } = useQuery(getCartQueryOptions(accountId));
  return <CountBadge count={data?.totalQuantity} unit="sản phẩm" />;
}
