import { formatCurrency } from "@/utils/currency";

export default function OrderItems({ items }) {
  return (
    <ul className="grid gap-2 border-y border-border py-4 text-sm">
      {items.map((item) => (
        <li key={item.productId} className="flex justify-between gap-4">
          <span className="min-w-0 wrap-break-word">
            {item.productName} × {item.quantity}
          </span>
          <span className="shrink-0">{formatCurrency(item.lineTotal)}</span>
        </li>
      ))}
    </ul>
  );
}
