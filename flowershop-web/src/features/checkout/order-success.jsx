"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { PAYMENT_METHOD } from "@/constants/enums";
import PriceSummary from "@/features/checkout/price-summary";
import OrderItems from "@/features/orders/order-items";
import PayButton from "@/features/orders/pay-button";

export default function OrderSuccess({ accountId, order }) {
  const isOnline = order.paymentMethod === PAYMENT_METHOD.BankTransfer;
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
        {isOnline ? "Đơn hàng đang chờ thanh toán" : "Đặt hàng thành công"}
      </h1>
      <p className="wrap-anywhere text-foreground">
        Mã đơn hàng: <strong>{order.orderCode}</strong>
      </p>
      <OrderItems items={order.items} />
      <PriceSummary price={order} />
      {isOnline ? (
        <>
          <p className="text-sm text-muted">
            Cửa hàng chuẩn bị hoa sau khi nhận được tiền. Bạn cũng có thể thanh toán sau trong trang
            đơn hàng, khi đơn còn hạn.
          </p>
          <PayButton accountId={accountId} orderId={order.orderId} />
        </>
      ) : (
        <p className="text-sm text-muted">Bạn thanh toán bằng tiền mặt khi nhận hoa.</p>
      )}
      <div className="flex flex-wrap gap-3">
        <Link
          href={`/orders/${order.orderId}`}
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-control bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
        >
          Xem đơn hàng
        </Link>
        <Link
          href="/products"
          className="inline-flex min-h-11 items-center rounded-control border border-primary bg-surface px-4 text-sm font-semibold text-primary hover:bg-background"
        >
          Tiếp tục mua hoa
        </Link>
      </div>
    </section>
  );
}
