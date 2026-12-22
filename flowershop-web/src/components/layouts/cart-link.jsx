"use client";

import Link from "next/link";
import Icon from "@/components/ui/icon";
import CartCount from "@/features/cart/cart-count";
import { useAuth } from "@/providers/auth-provider";

// The header, the bar on phones and the quick links show the same link with the same live number.
export default function CartLink({ children, ...props }) {
  const { session } = useAuth();
  return (
    <Link {...props} href="/cart" prefetch={false}>
      <Icon name="cart" />
      {children}
      {session?.role === "Customer" && <CartCount accountId={session.accountId} />}
    </Link>
  );
}
