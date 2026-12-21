import { cn } from "@/utils/cn";

// One panel with a line between the rows, for every list of records.
export default function RowList({ className, ...props }) {
  return (
    <ul
      {...props}
      className={cn(
        "animate-appear divide-y divide-border rounded-control bg-surface *:p-4 *:first:rounded-t-control *:last:rounded-b-control sm:*:px-6 sm:*:py-5",
        className,
      )}
    />
  );
}
