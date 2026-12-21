"use client";

import { useEffect, useRef } from "react";
import ButtonLink from "@/components/ui/button-link";
import Icon from "@/components/ui/icon";
import PageTitle from "@/components/ui/page-title";
import { PAYMENT_METHOD } from "@/constants/enums";
import PriceSummary from "@/features/checkout/price-summary";
import OrderItems from "@/features/orders/order-items";
import PayButton from "@/features/orders/pay-button";
import { shortenOrderCodes } from "@/utils/order-code";

export default function OrderSuccess({ accountId, order }) {
  const isOnline = order.paymentMethod === PAYMENT_METHOD.BankTransfer;
  const titleRef = useRef(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby="order-success-title"
      className="mx-auto grid max-w-3xl gap-6 rounded-control bg-surface px-4 py-8 sm:px-10 sm:py-10"
    >
      <div className="grid justify-items-center gap-4 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-success-soft text-success">
          <Icon name={isOnline ? "card" : "check"} className="size-10" />
        </span>
        <PageTitle id="order-success-title" ref={titleRef}>
          {isOnline ? "Đơn hàng đang chờ thanh toán" : "Đặt hàng thành công"}
        </PageTitle>
        <p className="wrap-anywhere text-foreground">
          Mã đơn hàng: <strong>{shortenOrderCodes(order.orderCode)}</strong>
        </p>
      </div>
      <div className="grid gap-5 rounded-control border border-border p-4 sm:p-6">
        <OrderItems items={order.items} />
        <PriceSummary price={order} />
      </div>
      <div className="grid justify-items-center gap-5 text-center">
        {isOnline ? (
          <>
            <p className="text-sm text-muted">
              Cửa hàng chuẩn bị đơn hàng sau khi nhận được tiền. Bạn cũng có thể thanh toán sau
              trong trang đơn hàng, khi đơn còn hạn.
            </p>
            <PayButton accountId={accountId} orderId={order.orderId} />
          </>
        ) : (
          <p className="text-sm text-muted">Bạn thanh toán bằng tiền mặt khi nhận hàng.</p>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <ButtonLink href={`/orders/${order.orderId}`} prefetch={false}>
            Xem đơn hàng
          </ButtonLink>
          <ButtonLink href="/products" variant="secondary">
            Tiếp tục mua hàng
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
