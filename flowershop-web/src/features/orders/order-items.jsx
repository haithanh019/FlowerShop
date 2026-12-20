import { formatCurrency } from "@/utils/currency";

export default function OrderItems({ items }) {
  return (
    <ul className="divide-y divide-border border-b border-border text-sm">
      {items.map((item) => (
        <li key={item.productId} className="flex justify-between gap-4 py-3 first:pt-0">
          <span className="min-w-0 wrap-break-word">
            {item.productName} × {item.quantity}
          </span>
          <span className="shrink-0 font-medium">{formatCurrency(item.lineTotal)}</span>
        </li>
      ))}
    </ul>
  );
}
