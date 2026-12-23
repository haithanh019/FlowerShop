"use client";

import { useRef } from "react";
import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import QueryState from "@/components/common/query-state";
import ButtonLink from "@/components/ui/button-link";
import SectionTitle from "@/components/ui/section-title";
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/constants/enums";
import OrderStep from "@/features/admin-orders/order-step";
import {
  useAdminOrder,
  useAdminOrders,
  useOrderCount,
} from "@/features/admin-orders/use-admin-orders";
import { PAYMENT_STATUS_LABELS } from "@/features/orders/order-labels";
import ProductArtwork from "@/features/products/product-artwork";
import ProductPhoto from "@/features/products/product-photo";
import { cn } from "@/utils/cn";
import { formatCurrency } from "@/utils/currency";
import { formatDateTime } from "@/utils/date-time";
import { buildListHref } from "@/utils/list-href";

// Orders that wait for the shop, in the order of the work.
const VIEWS = [
  { status: ORDER_STATUS.Pending, label: "Chờ xác nhận" },
  { status: ORDER_STATUS.Confirmed, label: "Chờ chuẩn bị" },
  { status: ORDER_STATUS.Preparing, label: "Đang chuẩn bị" },
  { status: ORDER_STATUS.Shipping, label: "Đang giao" },
  { payment: PAYMENT_STATUS.RefundPending, label: "Chờ hoàn tiền" },
];

// A number that also chooses which orders are listed below.
function ViewTile({ accountId, view: { status, payment, label }, active }) {
  const filter = payment === undefined ? { status } : { paymentStatus: payment };
  const { data, isPending } = useOrderCount(accountId, filter);
  return (
    <li
      className={cn(
        "relative rounded-panel border bg-surface p-4 hover:border-primary",
        active ? "border-primary ring-1 ring-primary" : "border-border",
      )}
    >
      <Link
        // The first one is what the page opens with.
        href={buildListHref("/admin", { status: status || undefined, payment })}
        prefetch={false}
        scroll={false}
        aria-current={active ? "page" : undefined}
        className={cn(
          "text-sm after:absolute after:inset-0",
          active ? "font-semibold text-primary" : "text-muted",
        )}
      >
        {label}
      </Link>
      <p
        aria-busy={isPending}
        className={cn(
          "mt-1 text-3xl font-semibold sm:text-4xl",
          data ? "text-primary" : "text-muted",
        )}
      >
        {data ?? (isPending ? "…" : "–")}
      </p>
    </li>
  );
}

// The list has no products or address, so each card reads its own order.
function OpenOrder({ accountId, summary, onDone }) {
  const { data } = useAdminOrder(accountId, summary.id);
  const order = data?.order;
  const [first, ...others] = order?.items ?? [];
  const name = first ? `${first.productName} × ${first.quantity}` : summary.code;
  const { method, status } = summary.payment;

  return (
    <li className="group relative grid gap-3 rounded-panel border border-border bg-surface p-4">
      <div className="flex gap-4">
        <div className="w-16 shrink-0">
          {first ? <ProductPhoto productId={first.productId} sizes="5rem" /> : <ProductArtwork />}
        </div>
        <div className="grid min-w-0 flex-1 content-start gap-0.5 text-sm">
          <div className="flex items-start justify-between gap-3 text-base">
            <h3 className="min-w-0 font-semibold wrap-anywhere text-foreground">{name}</h3>
            <p className="shrink-0 font-semibold text-foreground">
              {formatCurrency(summary.totalAmount)}
            </p>
          </div>
          {others.length > 0 && <p className="text-foreground">và {others.length} món khác</p>}
          <p className="wrap-anywhere text-foreground">
            {[summary.recipientName, order?.address.district].filter(Boolean).join(" · ")}
          </p>
          <p className="text-muted">
            <time dateTime={summary.createdAt}>{formatDateTime(summary.createdAt)}</time>
            {" · "}
            {method === PAYMENT_METHOD.CashOnDelivery && status === PAYMENT_STATUS.Pending
              ? "Thu tiền mặt khi giao"
              : PAYMENT_STATUS_LABELS[status]}
          </p>
        </div>
      </div>
      <div className="flex gap-2 *:flex-1">
        <ButtonLink
          href={`/admin/orders/${summary.id}`}
          prefetch={false}
          variant="secondary"
          size="sm"
          aria-label={`Xem đơn ${summary.code}`}
        >
          Xem đơn
        </ButtonLink>
        <OrderStep
          accountId={accountId}
          order={summary}
          size="sm"
          ariaLabel={(label) => `${label} ${summary.code}`}
          onDone={onDone}
        />
      </div>
    </li>
  );
}

// aside: stands beside the list on wide screens, below it on the others.
export default function OpenOrders({ accountId, status, payment, aside }) {
  const wanted = payment === undefined ? { status: status ?? VIEWS[0].status } : { payment };
  const view =
    VIEWS.find((value) => value.status === wanted.status && value.payment === wanted.payment) ??
    VIEWS[0];
  const query = useAdminOrders(accountId, {
    status: view.status,
    paymentStatus: view.payment,
    page: 1,
  });
  const titleRef = useRef(null);

  return (
    <>
      <nav aria-labelledby="open-orders-title">
        <SectionTitle id="open-orders-title" className="mb-3">
          Đơn hàng cần xử lý
        </SectionTitle>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {VIEWS.map((value) => (
            <ViewTile
              key={value.label}
              accountId={accountId}
              view={value}
              active={value === view}
            />
          ))}
        </ul>
      </nav>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="work-title" className="min-w-0">
          <SectionTitle id="work-title" ref={titleRef} className="mb-3">
            Việc cần làm: {view.label.toLowerCase()}
          </SectionTitle>
          <QueryState query={query} label="Đang tải đơn hàng...">
            {({ items, totalPages }) =>
              items.length ? (
                <>
                  <ul aria-label={view.label} className="grid animate-appear gap-3">
                    {items.map((summary) => (
                      <OpenOrder
                        key={summary.id}
                        accountId={accountId}
                        summary={summary}
                        onDone={() => titleRef.current?.focus()}
                      />
                    ))}
                  </ul>
                  {totalPages > 1 && (
                    <ButtonLink
                      href={buildListHref("/admin/orders", {
                        status: view.status,
                        payment: view.payment,
                      })}
                      prefetch={false}
                      variant="secondary"
                      className="mt-4"
                    >
                      Xem tất cả đơn {view.label.toLowerCase()}
                    </ButtonLink>
                  )}
                </>
              ) : (
                <EmptyState icon="check" title="Không còn đơn nào ở bước này" description={null} />
              )
            }
          </QueryState>
        </section>
        {aside}
      </div>
    </>
  );
}
