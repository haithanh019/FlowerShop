"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/ui/icon";
import Spinner from "@/components/ui/spinner";
import { notifyAddedToCart } from "@/features/cart/cart-notice";
import { useAddCartItem } from "@/features/cart/use-cart";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { useAuth } from "@/providers/auth-provider";

function QuickAddButton({ name, busy = false, onClick }) {
  return (
    <button
      type="button"
      aria-label={`Thêm ${name} vào giỏ hàng`}
      title="Thêm vào giỏ hàng"
      disabled={busy}
      onClick={onClick}
      // Above the link that covers the whole card.
      className="absolute right-2 bottom-2 z-10 grid size-11 place-items-center rounded-full bg-surface text-primary shadow-panel hover:bg-primary hover:text-on-primary"
    >
      {busy ? <Spinner size="sm" /> : <Icon name="cart" />}
    </button>
  );
}

function CustomerQuickAdd({ accountId, product }) {
  const router = useRouter();
  const { mutateAsync } = useAddCartItem(accountId);
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      await mutateAsync({ productId: product.id, quantity: 1 });
      notifyAddedToCart(product.name, () => router.push("/cart"));
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
  }

  return <QuickAddButton name={product.name} busy={busy} onClick={() => void add()} />;
}

function GuestQuickAdd({ product }) {
  const router = useRouter();
  const page = `/products/${encodeURIComponent(product.slug)}`;
  return (
    <QuickAddButton
      name={product.name}
      onClick={() => router.push(`/login?next=${encodeURIComponent(page)}`)}
    />
  );
}

// One piece straight from the picture of a product card. A guest signs in and comes back to the
// product. The shop itself does not buy.
export default function QuickAdd({ product }) {
  const { status, session } = useAuth();
  if (!product.isInStock) return null;
  if (session?.role === "Customer") {
    return (
      <CustomerQuickAdd key={session.accountId} accountId={session.accountId} product={product} />
    );
  }
  return status === "guest" ? <GuestQuickAdd product={product} /> : null;
}
