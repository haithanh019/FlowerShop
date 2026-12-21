import Skeleton from "@/components/ui/skeleton";

// The two columns that the cart and the checkout share.
export default function CartSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="grid items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <div className="grid gap-2 sm:gap-3">
        {[0, 1].map((row) => (
          <div key={row} className="flex gap-4 rounded-control bg-surface p-3 sm:gap-6 sm:p-5">
            <Skeleton className="aspect-4/5 w-24 shrink-0 sm:w-28" />
            <div className="grid flex-1 content-start gap-3 pt-1">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="mt-2 h-10 w-36" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 rounded-control border-t-4 border-primary bg-surface p-5">
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}
