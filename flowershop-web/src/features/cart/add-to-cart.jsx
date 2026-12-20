"use client";

import { useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/button";
import QuantityField from "@/features/cart/quantity-field";
import { useAddCartItem } from "@/features/cart/use-cart";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { useAuth } from "@/providers/auth-provider";

const linkClasses =
  "inline-flex min-h-12 items-center justify-center rounded-control px-4 text-sm font-semibold";

function AddToCartControls({ accountId, productId }) {
  const [quantity, setQuantity] = useState(1);
  const { mutateAsync, isSuccess, error } = useAddCartItem(accountId);
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      await mutateAsync({ productId, quantity });
    } catch {
      // Shown below through the mutation error.
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <QuantityField
          label="Số lượng mua"
          value={quantity}
          onChange={setQuantity}
          disabled={busy}
        />
        <Button loading={busy} className="flex-1" onClick={() => void add()}>
          Thêm vào giỏ hàng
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
      <Link
        href={`/login?next=${encodeURIComponent(`/products/${encodeURIComponent(product.slug)}`)}`}
        prefetch={false}
        className={`${linkClasses} w-full bg-primary text-on-primary hover:bg-primary-hover`}
      >
        Đăng nhập để mua hàng
      </Link>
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
