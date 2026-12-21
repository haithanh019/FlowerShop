"use client";

import Link from "next/link";
import CountBadge from "@/components/common/count-badge";
import Icon from "@/components/ui/icon";
import CartCount from "@/features/cart/cart-count";
import ChatCount from "@/features/chat/chat-count";
import { useAuth } from "@/providers/auth-provider";

// The header and the quick links show the same two links with the same live numbers.
export function ChatLink({ className, children }) {
  const { session } = useAuth();
  return (
    <Link
      href={session?.role === "Admin" ? "/admin/messages" : "/messages"}
      prefetch={false}
      className={className}
    >
      <Icon name="chat" />
      {children}
      <ChatCount>{(count) => <CountBadge count={count} unit="tin mới" />}</ChatCount>
    </Link>
  );
}

export function CartLink({ className, children }) {
  const { session } = useAuth();
  return (
    <Link href="/cart" prefetch={false} className={className}>
      <Icon name="cart" />
      {children}
      {session?.role === "Customer" && <CartCount accountId={session.accountId} />}
    </Link>
  );
}
