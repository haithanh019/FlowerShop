"use client";

import { useQuery } from "@tanstack/react-query";
import CountBadge from "@/components/common/count-badge";
import { getUnreadCountQueryOptions } from "@/features/notifications/notification-service";

// Like CartCount: a failure shows no number and never interrupts the page.
export default function UnreadCount({ accountId }) {
  const { data } = useQuery(getUnreadCountQueryOptions(accountId));
  return <CountBadge count={data} unit="chưa đọc" />;
}
