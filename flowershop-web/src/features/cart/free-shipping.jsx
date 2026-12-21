import Icon from "@/components/ui/icon";
import { FREE_SHIPPING_FROM } from "@/constants/shipping";
import { formatCurrency } from "@/utils/currency";

// How far the flowers in the cart are from free delivery. The fee itself is set at the checkout.
export default function FreeShipping({ subtotal }) {
  const missing = FREE_SHIPPING_FROM - subtotal;
  const percent = Math.min(100, (subtotal / FREE_SHIPPING_FROM) * 100);
  return (
    <div className="rounded-control bg-success-soft p-3 text-sm text-success">
      <p className="flex items-start gap-2">
        <Icon name={missing > 0 ? "truck" : "check"} />
        <span>
          {missing > 0 ? (
            <>
              Mua thêm <strong>{formatCurrency(missing)}</strong> để được miễn phí giao hàng.
            </>
          ) : (
            "Đơn của bạn được miễn phí giao hàng."
          )}
        </span>
      </p>
      <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-success transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
