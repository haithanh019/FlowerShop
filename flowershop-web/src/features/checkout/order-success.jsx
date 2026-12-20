"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import PriceSummary from "@/features/checkout/price-summary";
import { formatCurrency } from "@/utils/currency";

export default function OrderSuccess({ order }) {
  const titleRef = useRef(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby="order-success-title"
      className="mx-auto grid max-w-2xl gap-5 rounded-panel border border-border bg-surface p-6 shadow-panel"
    >
      <h1
        id="order-success-title"
        ref={titleRef}
        tabIndex={-1}
        className="font-display text-3xl font-semibold text-primary"
      >
        Đặt hàng thành công
      </h1>
      <p className="wrap-anywhere text-foreground">
        Mã đơn hàng: <strong>{order.orderCode}</strong>
      </p>
      <ul className="grid gap-2 border-y border-border py-4 text-sm">
        {order.items.map((item) => (
          <li key={item.productId} className="flex justify-between gap-4">
            <span className="min-w-0 wrap-break-word">
              {item.productName} × {item.quantity}
            </span>
            <span className="shrink-0">{formatCurrency(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <PriceSummary price={order} />
      <p className="text-sm text-muted">Bạn thanh toán bằng tiền mặt khi nhận hoa.</p>
      <Link
        href="/products"
        className="inline-flex min-h-11 items-center justify-self-start rounded-control bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
      >
        Tiếp tục mua hoa
      </Link>
    </section>
  );
}
