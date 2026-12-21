import { cn } from "@/utils/cn";

const variants = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-primary/40 bg-surface text-primary hover:border-primary hover:bg-blush",
  accent: "bg-accent text-on-accent hover:bg-accent/90",
  ghost: "text-primary hover:bg-blush",
  danger: "bg-danger text-white hover:bg-danger/90",
  // Opens the question; the solid one confirms it.
  "danger-quiet": "border border-danger/40 bg-surface text-danger hover:bg-danger-soft",
};

const sizes = {
  sm: "min-h-10 px-4 text-sm",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-7 text-base",
};

// Shared by buttons and by links that look like one.
export function getButtonClasses({ variant = "primary", size = "md", className }) {
  if (!Object.hasOwn(variants, variant) || !Object.hasOwn(sizes, size)) {
    throw new TypeError("Unsupported button variant or size");
  }
  return cn(
    "inline-flex max-w-full items-center justify-center gap-2 rounded-full text-center font-semibold whitespace-normal wrap-break-word transition-[color,background-color,border-color,scale] duration-(--motion-duration-fast) ease-brand disabled:opacity-60 motion-safe:not-disabled:active:scale-97",
    variants[variant],
    sizes[size],
    className,
  );
}
