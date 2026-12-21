"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import BuyBar from "@/components/common/buy-bar";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import Icon from "@/components/ui/icon";
import PageTitle from "@/components/ui/page-title";
import CartSkeleton from "@/features/cart/cart-skeleton";
import FreeShipping from "@/features/cart/free-shipping";
import QuantityField from "@/features/cart/quantity-field";
import { useCart, useRemoveCartItem, useUpdateCartItem } from "@/features/cart/use-cart";
import ProductThumbnail from "@/features/products/product-thumbnail";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/utils/cn";
import { formatCurrency } from "@/utils/currency";

// One line of a table from the width where its columns fit; a compact card below it.
const COLUMNS =
  "sm:grid sm:grid-cols-[minmax(0,1fr)_9rem_8.5rem_2.75rem] sm:items-center sm:gap-x-4";

function CartRow({ item, disabled, onQuantityChange, onRemove }) {
  const href = `/products/${encodeURIComponent(item.productSlug)}`;
  return (
    <li className={cn("relative p-4 sm:px-6 sm:py-5", COLUMNS)}>
      <div className="flex min-w-0 gap-4">
        {/* The name next to it is the link for the keyboard and for screen readers. */}
        <Link href={href} tabIndex={-1} aria-hidden="true" className="w-22 shrink-0 sm:w-24">
          <ProductThumbnail key={item.imageUrl} url={item.imageUrl} />
        </Link>
        <div className="grid min-w-0 flex-1 content-start gap-1 sm:content-center">
          <h2 className="font-medium text-foreground wrap-break-word max-sm:pr-10 sm:text-lg">
            <Link href={href} className="rounded-sm hover:text-primary">
              {item.productName}
            </Link>
          </h2>
          <p className="text-sm text-muted">Đơn giá: {formatCurrency(item.unitPrice)}</p>
          {!item.isAvailable && (
            <p className="mt-1 rounded-control bg-warning-soft p-2 text-sm text-warning">
              Sản phẩm đã ngừng bán hoặc không đủ số lượng. Hãy giảm số lượng hoặc xóa khỏi giỏ.
            </p>
          )}
        </div>
      </div>
      {/* On a phone the amounts share one line below the name. */}
      <div className="flex flex-wrap items-center justify-between gap-3 max-sm:mt-3 sm:contents">
        <QuantityField
          label={`Số lượng ${item.productName}`}
          value={item.quantity}
          disabled={disabled}
          onChange={onQuantityChange}
        />
        <p className="text-lg font-semibold text-primary sm:text-right">
          {formatCurrency(item.lineTotal)}
        </p>
      </div>
      <Button
        variant="ghost"
        aria-label={`Xóa ${item.productName} khỏi giỏ hàng`}
        title="Xóa khỏi giỏ hàng"
        disabled={disabled}
        onClick={onRemove}
        className="min-w-11 px-0! text-muted hover:text-danger max-sm:absolute max-sm:top-2 max-sm:right-2"
      >
        <Icon name="trash" />
      </Button>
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
        <div className="rounded-control bg-surface">
          <div
            aria-hidden="true"
            className={cn(
              "border-b border-border px-6 py-3 text-sm font-medium text-muted max-sm:hidden",
              COLUMNS,
            )}
          >
            <span>Sản phẩm</span>
            <span className="text-center">Số lượng</span>
            <span className="text-right">Thành tiền</span>
          </div>
          <ul aria-busy={busy || undefined} className="divide-y divide-border">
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
        </div>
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
          <div className="mt-4">
            <FreeShipping subtotal={subtotal} />
          </div>
          <p className="mt-3 text-sm text-muted">Mã giảm giá được nhập ở bước đặt hàng.</p>
          <BuyBar label="Tạm tính" amount={subtotal} className="md:mt-5">
            <ButtonLink href="/checkout" prefetch={false} size="lg" className="md:w-full">
              Tiến hành đặt hàng
            </ButtonLink>
          </BuyBar>
          <Link
            href="/products"
            className="mt-3 flex min-h-11 items-center justify-center rounded-control text-sm font-semibold text-primary hover:underline"
          >
            Tiếp tục mua hàng
          </Link>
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
