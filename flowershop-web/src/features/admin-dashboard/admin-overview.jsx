"use client";

import Link from "next/link";
import QueryState from "@/components/common/query-state";
import Badge from "@/components/ui/badge";
import Icon from "@/components/ui/icon";
import SectionTitle from "@/components/ui/section-title";
import { ADMIN_LINKS } from "@/constants/admin-navigation";
import OpenOrders from "@/features/admin-dashboard/open-orders";
import Revenue from "@/features/admin-dashboard/revenue";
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
    <div className="grid gap-8">
      <Revenue accountId={accountId} />
      <OpenOrders
        accountId={accountId}
        status={status}
        payment={payment}
        aside={<LowStock accountId={accountId} />}
      />
      <section aria-labelledby="manage-title">
        <SectionTitle id="manage-title" className="mb-3">
          Quản lý cửa hàng
        </SectionTitle>
        <ul className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          {ADMIN_LINKS.slice(1).map(({ href, label, description, icon }) => (
            <li
              key={href}
              className="relative rounded-panel border border-border bg-surface p-4 hover:border-primary sm:p-5"
            >
              <Icon name={icon} className="mb-3 size-6 text-primary" />
              <h3 className="font-semibold text-foreground">
                <Link href={href} prefetch={false} className="after:absolute after:inset-0">
                  {label}
                </Link>
              </h3>
              <p className="mt-1 text-sm text-muted">{description}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
