"use client";

import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import OrderStatusBadge from "@/features/orders/order-status-badge";
import { useOrders } from "@/features/orders/use-orders";
import { formatCurrency } from "@/utils/currency";
import { formatDateTime } from "@/utils/date-time";

const LINK_CLASSES =
  "inline-flex min-h-11 items-center rounded-control border border-primary bg-surface px-4 text-sm font-semibold text-primary hover:bg-background";
const pageHref = (page) => (page > 1 ? `/orders?page=${page}` : "/orders");

export default function OrderList({ accountId, page }) {
  const query = useOrders(accountId, page);

  if (query.isPending) return <LoadingState label="Đang tải đơn hàng..." />;
  if (!query.data) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  const { items, totalPages } = query.data;
  if (!items.length) {
    return (
      <EmptyState
        title={page > 1 ? "Trang này không có đơn hàng" : "Chưa có đơn hàng"}
        description={page > 1 ? undefined : "Các đơn bạn đặt sẽ hiển thị tại đây."}
        action={
          <Link href={page > 1 ? "/orders" : "/products"} prefetch={false} className={LINK_CLASSES}>
            {page > 1 ? "Về trang đầu" : "Xem sản phẩm"}
          </Link>
        }
      />
    );
  }
  return (
    <>
      <ul className="grid gap-4">
        {items.map((order) => (
          <li
            key={order.id}
            className="relative grid gap-2 rounded-panel border border-border bg-surface p-4 hover:border-primary"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="min-w-0 text-sm font-semibold wrap-anywhere text-foreground">
                <Link
                  href={`/orders/${order.id}`}
                  prefetch={false}
                  className="after:absolute after:inset-0 hover:underline"
                >
                  {order.code}
                </Link>
              </h2>
              <OrderStatusBadge status={order.status} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
              <p>
                <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time> ·{" "}
                {order.totalQuantity} sản phẩm
              </p>
              <p className="font-semibold text-primary">{formatCurrency(order.totalAmount)}</p>
            </div>
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <nav
          aria-label="Phân trang đơn hàng"
          className="mt-6 flex flex-wrap items-center justify-center gap-3"
        >
          {page > 1 && (
            <Link href={pageHref(page - 1)} prefetch={false} className={LINK_CLASSES}>
              Trang trước
            </Link>
          )}
          <span className="text-sm text-muted">
            Trang {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link href={pageHref(page + 1)} prefetch={false} className={LINK_CLASSES}>
              Trang tiếp theo
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
