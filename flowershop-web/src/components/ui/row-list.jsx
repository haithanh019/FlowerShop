import { cn } from "@/utils/cn";

// One panel with a line between the rows, for every list of records.
export default function RowList({ className, ...props }) {
  return (
    <ul
      {...props}
      className={cn(
        "animate-appear divide-y divide-border rounded-panel border border-border bg-surface *:p-4 *:first:rounded-t-panel *:last:rounded-b-panel sm:*:px-6 sm:*:py-5",
        className,
      )}
    />
  );
}
