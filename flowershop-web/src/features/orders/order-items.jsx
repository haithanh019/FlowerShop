import ProductPhoto from "@/features/products/product-photo";
import { formatCurrency } from "@/utils/currency";

export default function OrderItems({ items }) {
  return (
    <ul className="divide-y divide-border border-b border-border text-sm">
      {items.map((item) => (
        <li
          key={item.productId}
          className="flex items-center justify-between gap-4 py-3 first:pt-0"
        >
          <span className="w-12 shrink-0">
            <ProductPhoto productId={item.productId} sizes="5rem" />
          </span>
          <span className="min-w-0 flex-1 wrap-break-word">
            {item.productName} × {item.quantity}
          </span>
          <span className="shrink-0 font-medium">{formatCurrency(item.lineTotal)}</span>
        </li>
      ))}
    </ul>
  );
}
