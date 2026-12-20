import Link from "next/link";
import OrderStatusBadge from "@/features/orders/order-status-badge";
import { formatCurrency } from "@/utils/currency";
import { formatDateTime } from "@/utils/date-time";

export default function OrderCard({ order, href, children }) {
  return (
    <li className="relative grid gap-2 rounded-panel border border-border bg-surface p-4 hover:border-primary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="min-w-0 text-sm font-semibold wrap-anywhere text-foreground">
          <Link
            href={href}
            prefetch={false}
            className="after:absolute after:inset-0 hover:underline"
          >
            {order.code}
          </Link>
        </h2>
        <OrderStatusBadge status={order.status} />
      </div>
      {children}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <p>
          <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time> ·{" "}
          {order.totalQuantity} sản phẩm
        </p>
        <p className="font-semibold text-primary">{formatCurrency(order.totalAmount)}</p>
      </div>
    </li>
  );
}
