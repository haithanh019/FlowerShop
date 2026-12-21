"use client";

import { useQuery } from "@tanstack/react-query";
import { getUnreadQueryOptions } from "@/features/chat/chat-service";
import { useAuth } from "@/providers/auth-provider";

function Count({ accountId, role, children }) {
  const { data } = useQuery(getUnreadQueryOptions(accountId, role));
  return data?.messageCount ? children(data.messageCount) : null;
}

// The number of unread messages of the signed-in account. Like CartCount, a failure shows nothing.
export default function ChatCount({ children }) {
  const { session } = useAuth();
  return (
    session && (
      <Count accountId={session.accountId} role={session.role}>
        {children}
      </Count>
    )
  );
}
