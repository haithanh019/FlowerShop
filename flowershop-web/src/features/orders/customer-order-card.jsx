"use client";

import Link from "next/link";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import { ORDER_STATUS } from "@/constants/enums";
import { ORDER_PROGRESS_TEXT } from "@/features/orders/order-labels";
import { isAwaitingPayment } from "@/features/orders/order-service";
import OrderStatusBadge from "@/features/orders/order-status-badge";
import { useReorder } from "@/features/orders/use-orders";
import ProductArtwork from "@/features/products/product-artwork";
import ProductPhoto from "@/features/products/product-photo";
import { cn } from "@/utils/cn";
import { formatCurrency } from "@/utils/currency";
import { formatDate } from "@/utils/date-time";

// The five steps in one line. The words below it say the same.
function ProgressBar({ status }) {
  return (
    <div aria-hidden="true" className="flex gap-1">
      {[0, 1, 2, 3, 4].map((step) => (
        <span
          key={step}
          className={cn("h-1.5 flex-1 rounded-full", step <= status ? "bg-primary" : "bg-border")}
        />
      ))}
    </div>
  );
}

export function ReorderButton({ accountId, order, size, variant, name = order.code }) {
  const { reorder, busy } = useReorder(accountId);
  return (
    <Button
      size={size}
      variant={variant}
      loading={busy}
      aria-label={`Mua lại ${name}`}
      onClick={() => void reorder(order.id)}
    >
      Mua lại
    </Button>
  );
}

export default function CustomerOrderCard({ accountId, order }) {
  const name = order.productName ?? order.code;
  const cancelled = order.status === ORDER_STATUS.Cancelled;
  const delivered = order.status === ORDER_STATUS.Delivered;
  const awaitingPayment = isAwaitingPayment(order);

  return (
    <li className="group relative grid gap-3 py-5">
      <div className="flex gap-4">
        <div className={cn("w-18 shrink-0 sm:w-20", cancelled && "opacity-60")}>
          {order.productId ? (
            <ProductPhoto productId={order.productId} sizes="5rem" />
          ) : (
            <ProductArtwork />
          )}
        </div>
        <div className="grid min-w-0 flex-1 content-start gap-1">
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 font-semibold wrap-anywhere text-foreground sm:text-lg">
              <Link
                href={`/orders/${order.id}`}
                prefetch={false}
                className="after:absolute after:inset-0 group-hover:text-primary"
              >
                {name}
              </Link>
            </h2>
            <span className="shrink-0">
              <OrderStatusBadge status={order.status} />
            </span>
          </div>
          <p className="text-sm wrap-anywhere text-muted">
            {order.productCount > 1 && `và ${order.productCount - 1} món khác · `}
            <time dateTime={order.createdAt}>{formatDate(order.createdAt)}</time>
            {order.productName && ` · ${order.code}`}
          </p>
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className={cn("font-semibold", cancelled ? "text-muted" : "text-foreground")}>
              {formatCurrency(order.totalAmount)}
            </p>
            {(cancelled || delivered || awaitingPayment) && (
              <div className="relative flex flex-wrap gap-2">
                {awaitingPayment && (
                  <ButtonLink href={`/orders/${order.id}`} prefetch={false} size="sm">
                    Thanh toán
                  </ButtonLink>
                )}
                {delivered && (
                  <ButtonLink href="/reviews" prefetch={false} size="sm" variant="secondary">
                    Đánh giá
                  </ButtonLink>
                )}
                {!awaitingPayment && (
                  <ReorderButton
                    accountId={accountId}
                    order={order}
                    size="sm"
                    variant={cancelled ? "secondary" : "primary"}
                    name={name}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {!cancelled && !delivered && (
        <div className="grid gap-2">
          <ProgressBar status={order.status} />
          <p className="text-sm text-muted">
            {awaitingPayment ? "Đơn đang chờ bạn chuyển khoản" : ORDER_PROGRESS_TEXT[order.status]}
          </p>
        </div>
      )}
    </li>
  );
}
