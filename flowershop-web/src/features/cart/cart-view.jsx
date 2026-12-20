"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import QuantityField from "@/features/cart/quantity-field";
import { useCart, useRemoveCartItem, useUpdateCartItem } from "@/features/cart/use-cart";
import ProductArtwork from "@/features/products/product-artwork";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { formatCurrency } from "@/utils/currency";

const IMAGE_SIZE = 96;

function CartImage({ url }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) return <ProductArtwork />;
  // Decorative: the product name is next to it. See ProductGallery about unoptimized.
  return (
    <Image
      src={url}
      alt=""
      width={IMAGE_SIZE}
      height={IMAGE_SIZE}
      unoptimized
      onError={() => setBroken(true)}
      className="aspect-square w-full rounded-control bg-background object-cover"
    />
  );
}

function CartRow({ item, disabled, onQuantityChange, onRemove }) {
  return (
    <li className="flex gap-4 rounded-panel border border-border bg-surface p-4">
      <div className="w-20 shrink-0 sm:w-24">
        <CartImage key={item.imageUrl} url={item.imageUrl} />
      </div>
      <div className="grid min-w-0 flex-1 gap-2">
        <h2 className="font-semibold text-foreground wrap-break-word">
          <Link
            href={`/products/${encodeURIComponent(item.productSlug)}`}
            className="rounded-sm hover:underline"
          >
            {item.productName}
          </Link>
        </h2>
        <p className="text-sm text-muted">Đơn giá: {formatCurrency(item.unitPrice)}</p>
        {!item.isAvailable && (
          <p className="rounded-control bg-warning-soft p-2 text-sm text-warning">
            Sản phẩm đã ngừng bán hoặc không đủ số lượng. Hãy giảm số lượng hoặc xóa khỏi giỏ.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <QuantityField
            label={`Số lượng ${item.productName}`}
            value={item.quantity}
            disabled={disabled}
            onChange={onQuantityChange}
          />
          <p className="font-semibold text-primary">{formatCurrency(item.lineTotal)}</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Xóa ${item.productName} khỏi giỏ hàng`}
          disabled={disabled}
          onClick={onRemove}
          className="justify-self-start"
        >
          Xóa
        </Button>
      </div>
    </li>
  );
}

export default function CartView({ accountId }) {
  const query = useCart(accountId);
  const update = useUpdateCartItem(accountId);
  const remove = useRemoveCartItem(accountId);
  const titleRef = useRef(null);
  // One change at a time, because every change is followed by a fresh read of the totals.
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  const [busy, setBusy] = useState(false);

  async function handleQuantity(item, quantity) {
    setBusy(true);
    try {
      await update.mutateAsync({ id: item.id, quantity });
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
  }

  async function handleRemove(item) {
    setBusy(true);
    try {
      await remove.mutateAsync(item.id);
      notify("success", "Đã xóa sản phẩm khỏi giỏ hàng.");
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
    // The row and its button may be gone.
    titleRef.current?.focus();
  }

  function renderCart() {
    if (query.isPending) return <LoadingState label="Đang tải giỏ hàng..." />;
    if (!query.data) {
      return (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      );
    }
    const { items, totalQuantity, subtotal } = query.data;
    if (!items.length) {
      return (
        <EmptyState
          title="Giỏ hàng trống"
          description="Hãy chọn những bó hoa bạn yêu thích."
          action={
            <Link
              href="/products"
              className="inline-flex min-h-11 items-center rounded-control bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Xem sản phẩm
            </Link>
          }
        />
      );
    }
    return (
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ul aria-busy={busy || undefined} className="grid gap-4">
          {items.map((item) => (
            <CartRow
              key={item.id}
              item={item}
              disabled={busy}
              onQuantityChange={(quantity) => void handleQuantity(item, quantity)}
              onRemove={() => void handleRemove(item)}
            />
          ))}
        </ul>
        <section
          aria-labelledby="cart-summary-title"
          className="rounded-panel border border-border bg-surface p-5 shadow-panel"
        >
          <h2 id="cart-summary-title" className="text-lg font-semibold text-foreground">
            Tóm tắt giỏ hàng
          </h2>
          <dl
            aria-live="polite"
            className="mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm text-muted"
          >
            <dt>Số lượng</dt>
            <dd className="text-right text-foreground">{totalQuantity}</dd>
            <dt>Tạm tính</dt>
            <dd className="text-right text-lg font-semibold text-primary">
              {formatCurrency(subtotal)}
            </dd>
          </dl>
          {items.some(({ isAvailable }) => !isAvailable) && (
            <p className="mt-3 text-sm text-muted">
              Tạm tính không gồm các sản phẩm chưa thể đặt mua.
            </p>
          )}
          <Link
            href="/checkout"
            prefetch={false}
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-control bg-primary px-6 font-semibold text-on-primary hover:bg-primary-hover"
          >
            Tiến hành đặt hàng
          </Link>
        </section>
      </div>
    );
  }

  return (
    <>
      <h1
        ref={titleRef}
        tabIndex={-1}
        className="mb-8 font-display text-3xl font-semibold text-primary sm:text-4xl"
      >
        Giỏ hàng
      </h1>
      {renderCart()}
    </>
  );
}
