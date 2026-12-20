import { CHOICE_CLASSES } from "@/components/ui/control-styles";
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
      <legend className="mb-2 text-sm font-semibold text-foreground">Phương thức thanh toán</legend>
      {methods.map((method) => (
        <label key={method} className={`${CHOICE_CLASSES} items-center`}>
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
