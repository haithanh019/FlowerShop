"use client";

import { useRef } from "react";
import ConfirmAction from "@/components/common/confirm-action";
import QueryState from "@/components/common/query-state";
import ButtonLink from "@/components/ui/button-link";
import AskShopButton from "@/features/chat/ask-shop-button";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/constants/enums";
import { ReorderButton } from "@/features/orders/customer-order-card";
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
          {[ORDER_STATUS.Delivered, ORDER_STATUS.Cancelled].includes(order.status) && (
            <div className="flex flex-wrap gap-3">
              <ReorderButton accountId={accountId} order={order} />
              {order.status === ORDER_STATUS.Delivered && (
                <ButtonLink href="/reviews" prefetch={false} variant="secondary">
                  Đánh giá sản phẩm
                </ButtonLink>
              )}
            </div>
          )}
          <AskShopButton
            text={`Tiệm ơi, mình muốn hỏi về đơn ${order.code}: `}
            className="border-y border-border"
          >
            Hỏi tiệm về đơn này
          </AskShopButton>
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
