import { cn } from "@/utils/cn";

const sizes = { sm: "size-4", md: "size-6", lg: "size-8" };

// Decorative only. A surrounding LoadingState or button supplies the accessible label.
export default function Spinner({ size = "md", className }) {
  if (!Object.hasOwn(sizes, size)) throw new TypeError("Unsupported spinner size");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block shrink-0 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin",
        sizes[size],
        className,
      )}
    />
  );
}
