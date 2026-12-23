"use client";

import ConfirmAction from "@/components/common/confirm-action";
import { getNextStep, needsCodCollection } from "@/features/admin-orders/admin-order-service";
import { useChangeOrder } from "@/features/admin-orders/use-admin-orders";
import { ORDER_STATUS_LABELS } from "@/features/orders/order-labels";
import { formatCurrency } from "@/utils/currency";

// The one thing that takes the order further. Nothing while the shop has to wait for the money.
export default function OrderStep({ accountId, order, size, ariaLabel, onDone }) {
  const { mutateAsync } = useChangeOrder(accountId);
  const next = getNextStep(order);
  const orderId = order.id;
  const shared = { size, onDone };

  if (needsCodCollection(order)) {
    return (
      <ConfirmAction
        {...shared}
        key="cod"
        label="Đã thu tiền COD"
        ariaLabel={ariaLabel?.("Đã thu tiền COD")}
        title="Xác nhận đã thu tiền?"
        description={`Ghi nhận đã thu ${formatCurrency(order.totalAmount)} tiền mặt. Thao tác này không thể hoàn tác.`}
        confirmLabel="Đã thu đủ tiền"
        successMessage="Đã ghi nhận thanh toán."
        onConfirm={() => mutateAsync({ action: "confirmCod", orderId })}
      />
    );
  }
  if (!next) return null;
  return (
    <ConfirmAction
      {...shared}
      key={next.status}
      label={next.label}
      ariaLabel={ariaLabel?.(next.label)}
      title={`${next.label}?`}
      description={`Đơn hàng sẽ chuyển sang "${ORDER_STATUS_LABELS[next.status].label}" và khách hàng nhận được thông báo. Không thể quay lại trạng thái trước.`}
      successMessage="Đã cập nhật trạng thái đơn hàng."
      onConfirm={() =>
        mutateAsync({ action: "updateStatus", orderId, body: { status: next.status } })
      }
    />
  );
}
