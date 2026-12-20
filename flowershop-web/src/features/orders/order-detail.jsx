"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { ORDER_STATUS } from "@/constants/enums";
import AddressDetails from "@/features/addresses/address-details";
import PriceSummary from "@/features/checkout/price-summary";
import OrderItems from "@/features/orders/order-items";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/features/orders/order-labels";
import { canCancelOrder } from "@/features/orders/order-service";
import OrderStatusBadge from "@/features/orders/order-status-badge";
import { useCancelOrder, useOrder } from "@/features/orders/use-orders";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { formatDateTime } from "@/utils/date-time";

function Section({ title, children }) {
  return (
    <section className="rounded-panel border border-border bg-surface p-5">
      <h2 className="mb-3 text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export default function OrderDetail({ accountId, orderId }) {
  const query = useOrder(accountId, orderId);
  const cancel = useCancelOrder(accountId);
  const titleRef = useRef(null);
  const [confirming, setConfirming] = useState(false);
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  const [busy, setBusy] = useState(false);

  async function handleCancel() {
    setBusy(true);
    try {
      await cancel.mutateAsync(orderId);
      notify("success", "Đã hủy đơn hàng.");
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
    setConfirming(false);
    // The cancel button is gone once the order is cancelled or confirmed.
    titleRef.current?.focus();
  }

  if (query.isPending) return <LoadingState label="Đang tải đơn hàng..." />;
  if (!query.data) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  const order = query.data;
  return (
    <>
      <div className="mb-8 grid gap-3">
        <h1
          ref={titleRef}
          tabIndex={-1}
          className="font-display text-3xl font-semibold text-primary sm:text-4xl"
        >
          Chi tiết đơn hàng
        </h1>
        <p className="text-sm wrap-anywhere text-muted">
          Mã đơn hàng: <strong className="text-foreground">{order.code}</strong>
        </p>
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <OrderStatusBadge status={order.status} />
          <span>
            Đặt lúc <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
          </span>
        </div>
      </div>
      <div className="grid gap-6">
        <Section title="Sản phẩm">
          <OrderItems items={order.items} />
          <div className="mt-4">
            <PriceSummary price={order} />
          </div>
        </Section>
        <Section title="Địa chỉ nhận hoa">
          <AddressDetails address={order.address} />
        </Section>
        <Section title="Thanh toán và ghi chú">
          <div className="grid gap-2 text-sm text-muted">
            {order.payment && (
              <p>
                {PAYMENT_METHOD_LABELS[order.payment.method]} ·{" "}
                {PAYMENT_STATUS_LABELS[order.payment.status]}
              </p>
            )}
            <p className="whitespace-pre-line wrap-break-word">
              {order.note ?? "Không có ghi chú."}
            </p>
          </div>
        </Section>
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
            <Button variant="danger" disabled={busy} onClick={() => setConfirming(true)}>
              Hủy đơn hàng
            </Button>
            <p className="text-sm text-muted">Bạn có thể hủy khi cửa hàng chưa xác nhận đơn.</p>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        onConfirm={() => void handleCancel()}
        title="Hủy đơn hàng?"
        description="Đơn đã hủy không thể khôi phục. Nếu vẫn muốn mua, bạn cần đặt đơn mới."
        confirmLabel="Xác nhận hủy"
        cancelLabel="Giữ đơn hàng"
        destructive
        busy={busy}
      />
    </>
  );
}
