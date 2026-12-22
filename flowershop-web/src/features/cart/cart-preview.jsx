"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import QueryState from "@/components/common/query-state";
import ButtonLink from "@/components/ui/button-link";
import { useCart } from "@/features/cart/use-cart";
import ProductThumbnail from "@/features/products/product-thumbnail";
import { formatCurrency } from "@/utils/currency";

const VISIBLE_ITEMS = 4;
// A pointer on its way elsewhere opens nothing, and one that slips off for a moment closes nothing.
const OPEN_DELAY_MS = 120;
const CLOSE_DELAY_MS = 250;

function PreviewContent({ items, subtotal }) {
  if (!items.length) {
    return (
      <div className="grid justify-items-center gap-3 px-4 py-6 text-center text-sm text-muted">
        <p>Giỏ hàng của bạn đang trống.</p>
        <ButtonLink href="/products" size="sm">
          Xem sản phẩm
        </ButtonLink>
      </div>
    );
  }
  const hidden = items.length - VISIBLE_ITEMS;
  return (
    <>
      <ul className="divide-y divide-border">
        {items.slice(0, VISIBLE_ITEMS).map((item) => (
          <li key={item.id}>
            <Link
              href={`/products/${encodeURIComponent(item.productSlug)}`}
              className="flex items-center gap-3 px-4 py-3 text-sm -outline-offset-2 hover:bg-subtle"
            >
              <span className="w-12 shrink-0">
                <ProductThumbnail url={item.imageUrl} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-medium wrap-break-word">{item.productName}</span>
                <span className="mt-0.5 block text-muted">
                  {item.quantity} × {formatCurrency(item.unitPrice)}
                </span>
                {!item.isAvailable && (
                  <span className="mt-0.5 block text-xs text-warning">Chưa thể đặt mua</span>
                )}
              </span>
              <span className="shrink-0 font-semibold text-foreground">
                {formatCurrency(item.lineTotal)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <p className="border-t border-border px-4 py-2 text-center text-sm text-muted">
          và {hidden} sản phẩm khác trong giỏ
        </p>
      )}
      <div className="border-t border-border p-4">
        <p className="flex items-baseline justify-between gap-3 text-sm text-muted">
          Tạm tính
          <span className="text-lg font-semibold text-foreground">{formatCurrency(subtotal)}</span>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ButtonLink href="/cart" prefetch={false} variant="secondary" size="sm">
            Xem giỏ hàng
          </ButtonLink>
          <ButtonLink href="/checkout" prefetch={false} size="sm">
            Đặt hàng
          </ButtonLink>
        </div>
      </div>
    </>
  );
}

function PreviewPanel({ accountId }) {
  const query = useCart(accountId);
  return (
    <section
      aria-label="Xem nhanh giỏ hàng"
      className="overflow-hidden rounded-control border border-border bg-surface text-foreground shadow-panel [--color-focus:var(--color-primary-hover)]"
    >
      <h2 className="border-b border-border px-4 py-3 font-semibold">Giỏ hàng của bạn</h2>
      <QueryState query={query} label="Đang tải giỏ hàng...">
        {(cart) => <PreviewContent {...cart} />}
      </QueryState>
    </section>
  );
}

// What is in the cart, shown while a mouse rests on the cart link. Touch and keyboard follow the
// link to the cart itself, which has everything shown here.
export default function CartPreview({ accountId, children }) {
  const pathname = usePathname();
  // Open belongs to one page, so that following any link closes the preview.
  const [openOn, setOpenOn] = useState(null);
  const timer = useRef(null);
  const isCartPage = pathname === "/cart" || pathname === "/checkout";
  const open = openOn === pathname && !isCartPage;

  function schedule(value, delay) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpenOn(value), delay);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return undefined;
    function closeOnEscape(event) {
      if (event.key === "Escape") setOpenOn(null);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <div
      className="relative"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") schedule(pathname, OPEN_DELAY_MS);
      }}
      onPointerLeave={() => schedule(null, CLOSE_DELAY_MS)}
      onClick={(event) => {
        if (event.target.closest("a")) schedule(null, 0);
      }}
    >
      {children}
      {open && (
        // The space above the panel belongs to it, so the pointer can cross it.
        <div className="absolute top-full right-0 z-20 w-88 animate-appear pt-2">
          <PreviewPanel accountId={accountId} />
        </div>
      )}
    </div>
  );
}
