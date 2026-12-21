import PageTitle from "@/components/ui/page-title";
import AddressDetails from "@/features/addresses/address-details";
import PriceSummary from "@/features/checkout/price-summary";
import OrderItems from "@/features/orders/order-items";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/features/orders/order-labels";
import OrderProgress from "@/features/orders/order-progress";
import OrderStatusBadge from "@/features/orders/order-status-badge";
import { formatDateTime } from "@/utils/date-time";

function Section({ title, children }) {
  return (
    <section className="rounded-control bg-surface p-4 sm:p-6">
      <h2 className="mb-4 text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

// The same order for the customer and for the shop. The actions are passed as children; notice comes first.
export default function OrderContent({ order, customerEmail, titleRef, notice, children }) {
  return (
    <>
      <div className="mb-3 grid gap-2 rounded-control bg-surface p-4 sm:mb-4 sm:gap-3 sm:p-6">
        <PageTitle ref={titleRef}>Chi tiết đơn hàng</PageTitle>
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
        <OrderProgress status={order.status} />
      </div>
      <div className="grid gap-3 sm:gap-4">
        {notice}
        <div className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Section title="Sản phẩm">
            <OrderItems items={order.items} />
            <div className="mt-4">
              <PriceSummary price={order} />
            </div>
          </Section>
          <div className="grid gap-3 sm:gap-4">
            <Section title="Địa chỉ nhận hàng">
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
          </div>
        </div>
        {children}
      </div>
    </>
  );
}
