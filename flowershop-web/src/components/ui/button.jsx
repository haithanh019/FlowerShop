import { cn } from "@/utils/cn";

const variants = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-primary bg-surface text-primary hover:bg-background",
  accent: "bg-accent text-on-accent hover:bg-accent/90",
  ghost: "text-primary hover:bg-background",
  danger: "bg-danger text-white hover:bg-danger/90",
};

const sizes = {
  sm: "min-h-10 px-3 text-sm",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-12 px-6 text-base",
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled = false,
  className,
  ...props
}) {
  if (!Object.hasOwn(variants, variant) || !Object.hasOwn(sizes, size)) {
    throw new TypeError("Unsupported button variant or size");
  }
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex max-w-full items-center justify-center gap-2 rounded-control font-semibold whitespace-normal wrap-break-word transition-colors duration-(--motion-duration-fast) ease-brand disabled:opacity-60",
        variants[variant],
        sizes[size],
        className,
      )}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 shrink-0 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin"
        />
      )}
      {children}
    </button>
  );
}
