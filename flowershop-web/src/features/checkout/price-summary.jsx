import { formatCurrency } from "@/utils/currency";

// Backend amounts only. Without a voucher quote the API gives just the subtotal before ordering.
export default function PriceSummary({ price }) {
  const rows = [
    ["Tạm tính", formatCurrency(price.subtotal)],
    price.shippingFee !== undefined && ["Phí giao hàng", formatCurrency(price.shippingFee)],
    price.discountAmount > 0 && ["Giảm giá", `−${formatCurrency(price.discountAmount)}`],
  ].filter(Boolean);
  return (
    <dl aria-live="polite" className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm text-muted">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt>{label}</dt>
          <dd className="text-right text-foreground">{value}</dd>
        </div>
      ))}
      {price.totalAmount !== undefined && (
        <div className="contents">
          <dt className="font-semibold text-foreground">Tổng thanh toán</dt>
          <dd className="text-right text-lg font-semibold text-primary">
            {formatCurrency(price.totalAmount)}
          </dd>
        </div>
      )}
    </dl>
  );
}
