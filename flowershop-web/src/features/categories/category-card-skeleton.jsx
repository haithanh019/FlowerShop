import Skeleton from "@/components/ui/skeleton";

export default function CategoryCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      data-testid="category-card-skeleton"
      className="min-w-0 rounded-panel border border-border bg-surface p-5 sm:p-6"
    >
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-4 h-6 w-2/3" />
      <div className="mt-4 grid gap-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
      </div>
      <Skeleton className="mt-6 h-5 w-32" />
    </div>
  );
}
