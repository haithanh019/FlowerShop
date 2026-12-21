"use client";

import Link from "next/link";
import Icon from "@/components/ui/icon";
import CartCount from "@/features/cart/cart-count";
import { useAuth } from "@/providers/auth-provider";

// The header and the quick links show the same link with the same live number.
export default function CartLink({ className, children }) {
  const { session } = useAuth();
  return (
    <Link href="/cart" prefetch={false} className={className}>
      <Icon name="cart" />
      {children}
      {session?.role === "Customer" && <CartCount accountId={session.accountId} />}
    </Link>
  );
}
