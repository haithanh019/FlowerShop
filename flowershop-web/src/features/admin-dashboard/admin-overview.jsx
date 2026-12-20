"use client";

import Link from "next/link";
import QueryState from "@/components/common/query-state";
import Badge from "@/components/ui/badge";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/constants/enums";
import { useOrderCount } from "@/features/admin-orders/use-admin-orders";
import { LOW_STOCK } from "@/features/admin-products/admin-product-service";
import { useLowStock } from "@/features/admin-products/use-admin-products";
import { cn } from "@/utils/cn";
import { buildListHref } from "@/utils/list-href";

// Orders that wait for the shop, in the order of the work: [filter, address of the list, label].
const OPEN_ORDERS = [
  ...[
    [ORDER_STATUS.Pending, "Chờ xác nhận"],
    [ORDER_STATUS.Confirmed, "Chờ chuẩn bị"],
    [ORDER_STATUS.Preparing, "Đang chuẩn bị"],
    [ORDER_STATUS.Shipping, "Đang giao"],
  ].map(([status, label]) => [{ status }, { status }, label]),
  [
    { paymentStatus: PAYMENT_STATUS.RefundPending },
    { payment: PAYMENT_STATUS.RefundPending },
    "Chờ hoàn tiền",
  ],
];

function OrderTile({ accountId, filter, search, label }) {
  const { data, isPending } = useOrderCount(accountId, filter);
  return (
    <li className="relative rounded-panel border border-border bg-surface p-5 transition-colors hover:border-primary">
      <Link
        href={buildListHref("/admin/orders", search)}
        prefetch={false}
        className="text-sm text-muted after:absolute after:inset-0"
      >
        {label}
      </Link>
      <p
        aria-busy={isPending}
        className={cn("mt-2 text-4xl font-semibold", data ? "text-primary" : "text-muted")}
      >
        {data ?? (isPending ? "…" : "–")}
      </p>
    </li>
  );
}

export default function AdminOverview({ accountId }) {
  const lowStock = useLowStock(accountId);
  return (
    <div className="mb-8 grid gap-8">
      <section aria-labelledby="open-orders-title">
        <h2 id="open-orders-title" className="mb-3 text-lg font-semibold text-foreground">
          Đơn hàng cần xử lý
        </h2>
        <ul className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          {OPEN_ORDERS.map(([filter, search, label]) => (
            <OrderTile
              key={label}
              accountId={accountId}
              filter={filter}
              search={search}
              label={label}
            />
          ))}
        </ul>
      </section>
      <section aria-labelledby="low-stock-title">
        <h2 id="low-stock-title" className="mb-3 text-lg font-semibold text-foreground">
          Sắp hết hàng
        </h2>
        <QueryState query={lowStock} label="Đang tải tồn kho...">
          {({ items, totalCount }) =>
            items.length ? (
              <>
                <ul className="divide-y divide-border rounded-panel border border-border bg-surface px-4">
                  {items.map(({ id, name, stockQuantity }) => (
                    <li key={id} className="flex items-center justify-between gap-4 text-sm">
                      <Link
                        href={`/admin/products/${id}`}
                        prefetch={false}
                        className="inline-flex min-h-11 min-w-0 items-center font-medium wrap-anywhere text-foreground hover:underline"
                      >
                        {name}
                      </Link>
                      <Badge variant={stockQuantity ? "warning" : "danger"}>
                        Còn {stockQuantity}
                      </Badge>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-muted">
                  {totalCount} sản phẩm đang bán còn từ {LOW_STOCK} trở xuống.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted">Mọi sản phẩm đang bán đều còn trên {LOW_STOCK}.</p>
            )
          }
        </QueryState>
      </section>
    </div>
  );
}
