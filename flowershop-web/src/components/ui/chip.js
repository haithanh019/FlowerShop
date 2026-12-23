import { cn } from "@/utils/cn";

// A choice of one tap, as a link or a button.
export function chipClasses(active) {
  return cn(
    "inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap",
    active
      ? "border-foreground bg-foreground text-surface"
      : "border-border bg-surface text-foreground hover:border-primary hover:text-primary",
  );
}
