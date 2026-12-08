import { cn } from "@/utils/cn";

const variants = {
  neutral: "bg-background text-muted border-border",
  primary: "bg-primary text-on-primary border-primary",
  success: "bg-success-soft text-success border-success/20",
  warning: "bg-warning-soft text-warning border-warning/20",
  danger: "bg-danger-soft text-danger border-danger/20",
  info: "bg-info-soft text-info border-info/20",
};

export default function Badge({ variant = "neutral", className, children, ...props }) {
  if (!Object.hasOwn(variants, variant)) throw new TypeError("Unsupported badge variant");
  return (
    <span
      {...props}
      className={cn(
        "inline-flex max-w-full items-center rounded-full border px-3 py-1 text-xs font-medium wrap-break-word",
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
