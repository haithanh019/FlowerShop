import Icon from "@/components/ui/icon";
import { ORDER_STATUS } from "@/constants/enums";
import { cn } from "@/utils/cn";

const STEPS = [
  [ORDER_STATUS.Pending, "Đặt hàng"],
  [ORDER_STATUS.Confirmed, "Xác nhận"],
  [ORDER_STATUS.Preparing, "Chuẩn bị"],
  [ORDER_STATUS.Shipping, "Giao hàng"],
  [ORDER_STATUS.Delivered, "Hoàn tất"],
];

// A cancelled order has left this path, so it shows only its status label.
export default function OrderProgress({ status }) {
  const current = STEPS.findIndex(([step]) => step === status);
  if (current < 0) return null;
  return (
    <ol aria-label="Tiến trình đơn hàng" className="mt-3 grid grid-cols-5">
      {STEPS.map(([step, label], index) => {
        const reached = index <= current;
        return (
          <li
            key={step}
            aria-current={index === current ? "step" : undefined}
            className={cn(
              "relative grid justify-items-center gap-2 text-center text-xs sm:text-sm",
              index === current ? "font-semibold text-primary" : "text-muted",
            )}
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-4 right-1/2 h-0.5 w-full",
                  reached ? "bg-primary" : "bg-border",
                )}
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "relative z-10 grid size-8 place-items-center rounded-full",
                reached ? "bg-primary text-on-primary" : "border border-border bg-surface",
              )}
            >
              {reached ? <Icon name="check" className="size-4" /> : index + 1}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}
