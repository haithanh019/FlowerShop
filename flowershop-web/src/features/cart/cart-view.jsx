"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import BuyBar from "@/components/common/buy-bar";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import PageTitle from "@/components/ui/page-title";
import CartSkeleton from "@/features/cart/cart-skeleton";
import QuantityField from "@/features/cart/quantity-field";
import { useCart, useRemoveCartItem, useUpdateCartItem } from "@/features/cart/use-cart";
import ProductThumbnail from "@/features/products/product-thumbnail";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { formatCurrency } from "@/utils/currency";

function CartRow({ item, disabled, onQuantityChange, onRemove }) {
  return (
    <li className="flex gap-4 rounded-control bg-surface p-3 sm:gap-6 sm:p-5">
      <div className="w-24 shrink-0 sm:w-28">
        <ProductThumbnail key={item.imageUrl} url={item.imageUrl} />
      </div>
      <div className="grid min-w-0 flex-1 content-start gap-2">
        <h2 className="font-medium text-foreground wrap-break-word sm:text-lg">
          <Link
            href={`/products/${encodeURIComponent(item.productSlug)}`}
            className="rounded-sm hover:text-primary"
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
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <QuantityField
            label={`Số lượng ${item.productName}`}
            value={item.quantity}
            disabled={disabled}
            onChange={onQuantityChange}
          />
          <p className="font-semibold text-primary sm:text-lg">{formatCurrency(item.lineTotal)}</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Xóa ${item.productName} khỏi giỏ hàng`}
          disabled={disabled}
          onClick={onRemove}
          className="-ml-4 justify-self-start"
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
    if (query.isPending) {
      return (
        <LoadingState label="Đang tải giỏ hàng...">
          <CartSkeleton />
        </LoadingState>
      );
    }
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
          icon="cart"
          title="Giỏ hàng trống"
          description="Hãy chọn những bó hoa bạn yêu thích."
          action={<ButtonLink href="/products">Xem sản phẩm</ButtonLink>}
        />
      );
    }
    return (
      <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <ul aria-busy={busy || undefined} className="grid gap-2 sm:gap-3">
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
          className="rounded-control border-t-4 border-primary bg-surface p-5 lg:sticky lg:top-24"
        >
          <h2
            id="cart-summary-title"
            className="font-display text-xl font-semibold text-foreground"
          >
            Tóm tắt giỏ hàng
          </h2>
          <dl
            aria-live="polite"
            className="mt-4 grid grid-cols-[1fr_auto] gap-x-4 gap-y-3 text-sm text-muted"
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
          <BuyBar label="Tạm tính" amount={subtotal} className="md:mt-6">
            <ButtonLink href="/checkout" prefetch={false} size="lg" className="md:w-full">
              Tiến hành đặt hàng
            </ButtonLink>
          </BuyBar>
        </section>
      </div>
    );
  }

  return (
    <>
      <PageTitle ref={titleRef} className="mb-3 px-2 sm:mb-4 sm:px-0">
        Giỏ hàng
      </PageTitle>
      {renderCart()}
    </>
  );
}
