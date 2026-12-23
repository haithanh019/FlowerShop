"use client";

import Link from "next/link";
import QueryState from "@/components/common/query-state";
import Badge from "@/components/ui/badge";
import OpenOrders from "@/features/admin-dashboard/open-orders";
import { LOW_STOCK } from "@/features/admin-products/admin-product-service";
import { useLowStock } from "@/features/admin-products/use-admin-products";
import ProductPhoto from "@/features/products/product-photo";

function LowStock({ accountId }) {
  const query = useLowStock(accountId);
  return (
    <section
      aria-labelledby="low-stock-title"
      className="rounded-panel border border-border bg-surface p-4"
    >
      <h2 id="low-stock-title" className="mb-2 text-lg font-semibold text-foreground">
        Sắp hết hàng
      </h2>
      <QueryState query={query} label="Đang tải tồn kho...">
        {({ items, totalCount }) =>
          items.length ? (
            <>
              <ul className="divide-y divide-border">
                {items.map(({ id, name, stockQuantity }) => (
                  <li key={id} className="group relative flex items-center gap-3 py-2 text-sm">
                    <div className="w-10 shrink-0">
                      <ProductPhoto productId={id} sizes="5rem" />
                    </div>
                    <Link
                      href={`/admin/products/${id}`}
                      prefetch={false}
                      className="min-w-0 flex-1 font-medium wrap-anywhere text-foreground after:absolute after:inset-0 group-hover:text-primary"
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
  );
}

export default function AdminOverview({ accountId, status, payment }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <OpenOrders accountId={accountId} status={status} payment={payment} />
      <LowStock accountId={accountId} />
    </div>
  );
}
