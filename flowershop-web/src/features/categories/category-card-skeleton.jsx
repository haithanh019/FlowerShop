import Skeleton from "@/components/ui/skeleton";

export default function CategoryCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      data-testid="category-card-skeleton"
      className="min-w-0 rounded-control bg-surface p-2 pb-4"
    >
      <Skeleton className="aspect-4/5 w-full" />
      <Skeleton className="mt-4 h-6 w-2/3" />
      <Skeleton className="mt-3 h-3 w-5/6" />
    </div>
  );
}
