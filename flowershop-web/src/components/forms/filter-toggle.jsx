import Icon from "@/components/ui/icon";
import { cn } from "@/utils/cn";

// Folds the filters away on small screens, so the list itself starts on the first screen.
export default function FilterToggle({ open, onToggle, className, children }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={cn(
        "flex min-h-12 w-full items-center gap-3 rounded-control px-4 font-semibold text-foreground",
        className,
      )}
    >
      <Icon name="filter" className="size-5 text-primary" />
      Bộ lọc
      {children}
      <Icon
        name="chevron"
        className={cn(
          "ml-auto size-4 transition-[rotate] duration-(--motion-duration-normal) ease-brand",
          open ? "-rotate-90" : "rotate-90",
        )}
      />
    </button>
  );
}
