import AddressDetails from "@/features/addresses/address-details";
import PriceSummary from "@/features/checkout/price-summary";
import OrderItems from "@/features/orders/order-items";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/features/orders/order-labels";
import OrderStatusBadge from "@/features/orders/order-status-badge";
import { formatDateTime } from "@/utils/date-time";

function Section({ title, children }) {
  return (
    <section className="rounded-panel border border-border bg-surface p-5">
      <h2 className="mb-3 text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

// The same order for the customer and for the shop. The actions are passed as children; notice comes first.
export default function OrderContent({ order, customerEmail, titleRef, notice, children }) {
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
        {customerEmail && (
          <p className="text-sm wrap-anywhere text-muted">Khách hàng: {customerEmail}</p>
        )}
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <OrderStatusBadge status={order.status} />
          <span>
            Đặt lúc <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
          </span>
        </div>
      </div>
      <div className="grid gap-6">
        {notice}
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
            {order.payment?.refundedAt && (
              <p className="wrap-anywhere">
                Hoàn tiền lúc{" "}
                <time dateTime={order.payment.refundedAt}>
                  {formatDateTime(order.payment.refundedAt)}
                </time>
                , mã giao dịch {order.payment.refundReference}.
              </p>
            )}
            <p className="whitespace-pre-line wrap-break-word">
              {order.note ?? "Không có ghi chú."}
            </p>
          </div>
        </Section>
        {children}
      </div>
    </>
  );
}
