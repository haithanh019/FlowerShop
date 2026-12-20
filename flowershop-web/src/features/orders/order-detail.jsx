"use client";

import { useRef } from "react";
import Link from "next/link";
import ConfirmAction from "@/components/common/confirm-action";
import QueryState from "@/components/common/query-state";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/constants/enums";
import OrderContent from "@/features/orders/order-content";
import { canCancelOrder, isAwaitingPayment } from "@/features/orders/order-service";
import PendingPayment from "@/features/orders/pending-payment";
import { useCancelOrder, useOrder } from "@/features/orders/use-orders";

export default function OrderDetail({ accountId, orderId }) {
  const query = useOrder(accountId, orderId);
  const cancel = useCancelOrder(accountId);
  const titleRef = useRef(null);

  return (
    <QueryState query={query} label="Đang tải đơn hàng...">
      {(order) => (
        <OrderContent
          order={order}
          titleRef={titleRef}
          notice={
            isAwaitingPayment(order) && (
              <PendingPayment
                accountId={accountId}
                orderId={orderId}
                expiresAt={order.payment.expiresAt}
              />
            )
          }
        >
          {order.status === ORDER_STATUS.Delivered && (
            <Link
              href="/reviews"
              prefetch={false}
              className="inline-flex min-h-11 items-center justify-self-start rounded-control bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Đánh giá sản phẩm
            </Link>
          )}
          {canCancelOrder(order) && (
            <div className="grid justify-items-start gap-2">
              <ConfirmAction
                label="Hủy đơn hàng"
                variant="danger"
                title="Hủy đơn hàng?"
                description={`Đơn đã hủy không thể khôi phục. ${
                  order.payment?.status === PAYMENT_STATUS.Paid
                    ? "Cửa hàng sẽ hoàn lại số tiền bạn đã thanh toán."
                    : "Nếu vẫn muốn mua, bạn cần đặt đơn mới."
                }`}
                confirmLabel="Xác nhận hủy"
                cancelLabel="Giữ đơn hàng"
                successMessage="Đã hủy đơn hàng."
                onConfirm={() => cancel.mutateAsync(orderId)}
                onDone={() => titleRef.current?.focus()}
              />
              <p className="text-sm text-muted">Bạn có thể hủy khi cửa hàng chưa xác nhận đơn.</p>
            </div>
          )}
        </OrderContent>
      )}
    </QueryState>
  );
}
