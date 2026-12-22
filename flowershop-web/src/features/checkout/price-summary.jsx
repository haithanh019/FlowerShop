import { formatCurrency } from "@/utils/currency";

// Backend amounts only. Until the quote arrives just the subtotal is known.
export default function PriceSummary({ price }) {
  const rows = [
    ["Tạm tính", formatCurrency(price.subtotal)],
    price.shippingFee !== undefined && [
      "Phí giao hàng",
      price.shippingFee ? formatCurrency(price.shippingFee) : "Miễn phí",
    ],
    price.discountAmount > 0 && ["Giảm giá", `−${formatCurrency(price.discountAmount)}`],
  ].filter(Boolean);
  return (
    <dl aria-live="polite" className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-3 text-sm text-muted">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt>{label}</dt>
          <dd className="text-right text-foreground">{value}</dd>
        </div>
      ))}
      {price.totalAmount !== undefined && (
        <div className="contents">
          <dt className="font-semibold text-foreground">Tổng thanh toán</dt>
          <dd className="text-right text-xl font-semibold text-foreground">
            {formatCurrency(price.totalAmount)}
          </dd>
        </div>
      )}
    </dl>
  );
}
