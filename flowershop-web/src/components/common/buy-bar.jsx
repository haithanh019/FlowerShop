import { formatCurrency } from "@/utils/currency";
import { cn } from "@/utils/cn";

// On phones the buying controls stay above the bottom navigation; elsewhere they are in the page.
// alone: the bar takes the place of the navigation, on pages whose one job is the button in it.
// The amount repeats the summary of the page, so screen readers skip it.
export default function BuyBar({ label, amount, alone = false, className, children }) {
  return (
    <div
      data-buy-bar={alone ? "alone" : "above-navigation"}
      className={cn(
        "empty:hidden max-md:fixed max-md:inset-x-0 max-md:bottom-(--storefront-nav-clearance) max-md:z-20 max-md:border-t max-md:border-border max-md:bg-surface max-md:px-4 max-md:pt-2.5 max-md:pb-[calc(0.625rem+var(--buy-bar-inset))]",
        label && "max-md:flex max-md:items-center max-md:justify-between max-md:gap-4",
        className,
      )}
    >
      {label && (
        <p aria-hidden="true" className="text-xs text-muted md:hidden">
          {label}
          <span className="block text-lg leading-tight font-semibold text-foreground">
            {amount === undefined ? "…" : formatCurrency(amount)}
          </span>
        </p>
      )}
      {children}
    </div>
  );
}
