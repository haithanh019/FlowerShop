"use client";

import { useRef } from "react";
import Link from "next/link";
import ConfirmAction from "@/components/common/confirm-action";
import QueryState from "@/components/common/query-state";
import Icon from "@/components/ui/icon";
import { PAYMENT_STATUS } from "@/constants/enums";
import { canAdminCancel, needsRefund } from "@/features/admin-orders/admin-order-service";
import OrderStep from "@/features/admin-orders/order-step";
import RefundForm from "@/features/admin-orders/refund-form";
import { useAdminOrder, useChangeOrder } from "@/features/admin-orders/use-admin-orders";
import OrderContent from "@/features/orders/order-content";
import { isAwaitingPayment } from "@/features/orders/order-service";
import { formatCurrency } from "@/utils/currency";

export default function AdminOrderDetail({ accountId, orderId }) {
  const query = useAdminOrder(accountId, orderId);
  const { mutateAsync } = useChangeOrder(accountId);
  const titleRef = useRef(null);
  const focusTitle = () => titleRef.current?.focus();

  function renderActions(order, receivedAmount) {
    return (
      <div className="flex flex-wrap gap-3">
        {needsRefund(order) ? (
          <RefundForm
            accountId={accountId}
            orderId={orderId}
            amount={receivedAmount}
            onDone={focusTitle}
          />
        ) : (
          receivedAmount > 0 &&
          order.payment?.status !== PAYMENT_STATUS.Refunded &&
          receivedAmount !== order.totalAmount && (
            <p className="basis-full rounded-control bg-warning-soft p-3 text-sm text-warning">
              Khách hàng đã chuyển {formatCurrency(receivedAmount)}, khác với tổng tiền{" "}
              {formatCurrency(order.totalAmount)}. Hãy liên hệ khách hàng để xử lý phần chênh lệch.
            </p>
          )
        )}
        {isAwaitingPayment(order) && (
          <p className="basis-full text-sm text-muted">
            Khách hàng chưa chuyển khoản. Đơn chỉ được xác nhận sau khi nhận đủ tiền.
          </p>
        )}
        <OrderStep accountId={accountId} order={order} onDone={focusTitle} />
        {canAdminCancel(order) && (
          <ConfirmAction
            key="cancel"
            label="Hủy đơn hàng"
            variant="danger"
            title="Hủy đơn hàng?"
            description="Sản phẩm được trả lại kho và khách hàng nhận được thông báo. Đơn đã hủy không thể khôi phục."
            confirmLabel="Xác nhận hủy"
            cancelLabel="Giữ đơn hàng"
            successMessage="Đã hủy đơn hàng."
            onConfirm={() => mutateAsync({ action: "cancel", orderId })}
            onDone={focusTitle}
          />
        )}
      </div>
    );
  }

  return (
    <>
      <Link
        href="/admin/orders"
        prefetch={false}
        className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <Icon name="chevron" className="size-4 rotate-180" />
        Tất cả đơn hàng
      </Link>
      <QueryState query={query} label="Đang tải đơn hàng...">
        {({ customerEmail, receivedAmount, order }) => (
          <OrderContent order={order} customerEmail={customerEmail} titleRef={titleRef}>
            {renderActions(order, receivedAmount)}
          </OrderContent>
        )}
      </QueryState>
    </>
  );
}
