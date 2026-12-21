import RowList from "@/components/ui/row-list";
import Skeleton from "@/components/ui/skeleton";

// The shape of a list of records while it is read. The loading text belongs to the parent.
export default function RowsSkeleton({ rows = 4 }) {
  return (
    <RowList aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="grid gap-3">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
        </li>
      ))}
    </RowList>
  );
}
