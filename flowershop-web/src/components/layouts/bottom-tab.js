import { cn } from "@/utils/cn";

// One place in the bar at the bottom of a phone, in the shop and in the admin pages.
export const tabClasses = (active) =>
  cn(
    "relative flex size-full min-w-0 flex-col items-center justify-center gap-0.5 text-center text-[0.6875rem] leading-tight focus-visible:-outline-offset-2",
    active ? "font-semibold text-primary" : "font-medium text-muted hover:text-primary",
  );

export const BOTTOM_BAR_CLASSES =
  "fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom,0px)] md:hidden";
