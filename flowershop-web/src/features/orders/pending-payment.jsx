"use client";

import PayButton from "@/features/orders/pay-button";
import { usePaymentCheck } from "@/features/orders/use-orders";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { formatDateTime } from "@/utils/date-time";

export default function PendingPayment({ accountId, orderId, expiresAt }) {
  const check = usePaymentCheck(accountId, orderId);
  return (
    <section
      aria-labelledby="pending-payment"
      className="grid gap-3 rounded-control border border-accent bg-blush p-5 sm:p-6"
    >
      <h2 id="pending-payment" className="text-lg font-semibold text-foreground">
        Đơn hàng đang chờ thanh toán
      </h2>
      {expiresAt && (
        <p className="text-sm text-muted">
          Vui lòng thanh toán trước{" "}
          <time dateTime={expiresAt} className="font-semibold text-foreground">
            {formatDateTime(expiresAt)}
          </time>
          .
        </p>
      )}
      <p role="status" className="text-sm text-muted">
        {check.error
          ? `Chưa kiểm tra được khoản thanh toán. ${getSafeErrorMessage(check.error)}`
          : "Nếu bạn vừa chuyển khoản, trang này tự cập nhật khi cửa hàng nhận được tiền."}
      </p>
      <PayButton accountId={accountId} orderId={orderId} />
    </section>
  );
}
