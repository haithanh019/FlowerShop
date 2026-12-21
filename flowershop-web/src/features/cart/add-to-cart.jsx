"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import Icon from "@/components/ui/icon";
import QuantityField from "@/features/cart/quantity-field";
import { useAddCartItem } from "@/features/cart/use-cart";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { useAuth } from "@/providers/auth-provider";

function AddToCartControls({ accountId, productId }) {
  const [quantity, setQuantity] = useState(1);
  const router = useRouter();
  const { mutateAsync, isSuccess, error } = useAddCartItem(accountId);
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  // The value names the pressed button.
  const [busy, setBusy] = useState(null);

  async function add(action) {
    setBusy(action);
    try {
      await mutateAsync({ productId, quantity });
    } catch {
      // Shown below through the mutation error.
      setBusy(null);
      return;
    }
    // The buttons stay locked while the checkout opens, so nothing is added twice.
    if (action === "buy") router.push("/checkout");
    else setBusy(null);
  }

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2 md:flex-wrap md:gap-3">
        <QuantityField
          label="Số lượng mua"
          value={quantity}
          onChange={setQuantity}
          disabled={busy !== null}
        />
        <Button
          variant="secondary"
          loading={busy === "add"}
          disabled={busy !== null}
          className="shrink-0 max-md:w-12 max-md:px-0! md:flex-1"
          onClick={() => void add("add")}
        >
          {busy !== "add" && <Icon name="cart" />}
          <span className="max-md:sr-only">Thêm vào giỏ hàng</span>
        </Button>
        <Button
          loading={busy === "buy"}
          disabled={busy !== null}
          className="min-w-0 flex-1 max-md:px-2!"
          onClick={() => void add("buy")}
        >
          Mua ngay
        </Button>
      </div>
      {isSuccess && (
        <p role="status" className="text-sm font-medium text-success">
          Đã thêm vào giỏ hàng.{" "}
          <Link href="/cart" prefetch={false} className="font-semibold underline">
            Xem giỏ hàng
          </Link>
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {getSafeErrorMessage(error)}
        </p>
      )}
    </div>
  );
}

// Stock is checked again by the Backend; this only avoids offering an impossible purchase.
export default function AddToCart({ product }) {
  const { status, session } = useAuth();

  if (!product.isInStock || session?.role === "Admin") return null;
  if (session) {
    return (
      <AddToCartControls
        key={session.accountId}
        accountId={session.accountId}
        productId={product.id}
      />
    );
  }
  if (status === "guest") {
    return (
      <ButtonLink
        href={`/login?next=${encodeURIComponent(`/products/${encodeURIComponent(product.slug)}`)}`}
        prefetch={false}
        size="lg"
        className="w-full"
      >
        Đăng nhập để mua hàng
      </ButtonLink>
    );
  }
  return (
    <div className="grid gap-2">
      <Button disabled size="lg">
        Thêm vào giỏ hàng
      </Button>
      {status === "unavailable" && (
        <p className="text-sm text-muted">Không thể kiểm tra phiên đăng nhập. Vui lòng tải lại.</p>
      )}
    </div>
  );
}
