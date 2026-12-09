import Skeleton from "@/components/ui/skeleton";

// Match the intended storefront card footprint. Never expose fake product data.
export default function ProductCardSkeleton() {
  return (
    <div aria-hidden="true" className="min-w-0 rounded-panel border border-border bg-surface p-3">
      <Skeleton className="aspect-square w-full" />
      <div className="mt-3 grid gap-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="mt-2 h-10 w-full" />
      </div>
    </div>
  );
}
