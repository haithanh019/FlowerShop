import { PAYMENT_METHOD_LABELS } from "@/features/orders/order-labels";

export default function PaymentMethods({ methods, selected, onSelect, disabled }) {
  if (methods.length === 1) {
    return (
      <p className="mb-4 text-sm text-foreground">
        Phương thức thanh toán: {PAYMENT_METHOD_LABELS[selected]}.
      </p>
    );
  }
  return (
    <fieldset disabled={disabled} className="mb-4 grid min-w-0 gap-3">
      <legend className="mb-2 text-sm font-medium text-foreground">Phương thức thanh toán</legend>
      {methods.map((method) => (
        <label
          key={method}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-border px-4 py-3 text-sm text-foreground has-checked:border-primary has-checked:bg-background"
        >
          <input
            type="radio"
            name="paymentMethod"
            value={method}
            checked={method === selected}
            onChange={() => onSelect(method)}
            className="size-5 shrink-0 accent-primary"
          />
          {PAYMENT_METHOD_LABELS[method]}
        </label>
      ))}
    </fieldset>
  );
}
