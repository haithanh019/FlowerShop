"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BuyBar from "@/components/common/buy-bar";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import Icon from "@/components/ui/icon";
import { notifyAddedToCart } from "@/features/cart/cart-notice";
import QuantityField from "@/features/cart/quantity-field";
import { useAddCartItem } from "@/features/cart/use-cart";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { useAuth } from "@/providers/auth-provider";

const BUTTON_CLASSES = "min-w-0 flex-1 whitespace-nowrap max-lg:px-2! max-md:text-sm!";

function AddToCartControls({ accountId, product }) {
  const [quantity, setQuantity] = useState(1);
  const router = useRouter();
  const { mutateAsync, error } = useAddCartItem(accountId);
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  // The value names the pressed button.
  const [busy, setBusy] = useState(null);

  async function add(action) {
    setBusy(action);
    try {
      await mutateAsync({ productId: product.id, quantity });
    } catch {
      // Shown below through the mutation error.
      setBusy(null);
      return;
    }
    // The buttons stay locked while the checkout opens, so nothing is added twice.
    if (action === "buy") {
      router.push("/checkout");
      return;
    }
    notifyAddedToCart(product.name, () => router.push("/cart"));
    setBusy(null);
  }

  return (
    <>
      <div className="flex items-center justify-between gap-4 md:justify-start">
        <span aria-hidden="true" className="text-sm font-medium">
          Số lượng
        </span>
        <QuantityField
          label="Số lượng mua"
          value={quantity}
          onChange={setQuantity}
          disabled={busy !== null}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {getSafeErrorMessage(error)}
        </p>
      )}
      <BuyBar alone className="flex gap-2.5 md:gap-3">
        <Button
          variant="secondary"
          size="lg"
          loading={busy === "add"}
          disabled={busy !== null}
          className={BUTTON_CLASSES}
          onClick={() => void add("add")}
        >
          {busy !== "add" && <Icon name="cart" />}
          Thêm vào giỏ
        </Button>
        <Button
          size="lg"
          loading={busy === "buy"}
          disabled={busy !== null}
          className={BUTTON_CLASSES}
          onClick={() => void add("buy")}
        >
          Mua ngay
        </Button>
      </BuyBar>
    </>
  );
}

// Stock is checked again by the Backend; this only avoids offering an impossible purchase.
export default function AddToCart({ product }) {
  const { status, session } = useAuth();

  if (!product.isInStock || session?.role === "Admin") return null;
  if (session) {
    return (
      <AddToCartControls key={session.accountId} accountId={session.accountId} product={product} />
    );
  }
  if (status === "guest") {
    return (
      <BuyBar alone>
        <ButtonLink
          href={`/login?next=${encodeURIComponent(`/products/${encodeURIComponent(product.slug)}`)}`}
          prefetch={false}
          size="lg"
          className="w-full"
        >
          Đăng nhập để mua hàng
        </ButtonLink>
      </BuyBar>
    );
  }
  return (
    <>
      {status === "unavailable" && (
        <p className="text-sm text-muted">Không thể kiểm tra phiên đăng nhập. Vui lòng tải lại.</p>
      )}
      <BuyBar alone>
        <Button disabled size="lg" className="w-full">
          Thêm vào giỏ
        </Button>
      </BuyBar>
    </>
  );
}
