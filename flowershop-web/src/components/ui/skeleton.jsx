import { cn } from "@/utils/cn";

// Decorative placeholder; the parent owns the loading announcement and dimensions.
export default function Skeleton({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-control bg-border motion-safe:animate-pulse", className)}
    />
  );
}
