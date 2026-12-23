"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FilterToggle from "@/components/forms/filter-toggle";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { cn } from "@/utils/cn";
import { buildListHref } from "@/utils/list-href";

// Uncontrolled fields named after the URL parameters. A new filter always starts at page 1.
export default function FilterForm({ path, filters, children }) {
  const router = useRouter();
  // Only for phones; on wider screens the filters are always open.
  const [open, setOpen] = useState(false);
  const active = Object.values(filters).some((value) => value !== undefined);

  function handleSubmit(event) {
    event.preventDefault();
    const values = [...new FormData(event.currentTarget)].map(([name, text]) => [
      name,
      text.trim(),
    ]);
    router.push(buildListHref(path, Object.fromEntries(values)));
    setOpen(false);
  }

  return (
    <form
      // Follow the URL, so back and forward navigation also updates the fields.
      key={JSON.stringify(filters)}
      role="search"
      onSubmit={handleSubmit}
      className="mb-3 rounded-panel border border-border bg-surface sm:mb-4"
    >
      <FilterToggle open={open} onToggle={() => setOpen((value) => !value)} className="sm:hidden">
        {active && <Badge variant="primary">Đang lọc</Badge>}
      </FilterToggle>
      <div
        className={cn(
          "grid items-end gap-4 p-4 max-sm:border-t max-sm:border-border sm:grid-cols-2 xl:grid-cols-4",
          !open && "max-sm:hidden",
        )}
      >
        {children}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit">Lọc</Button>
          {active && (
            <Link
              href={path}
              prefetch={false}
              className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-primary underline"
            >
              Xóa bộ lọc
            </Link>
          )}
        </div>
      </div>
    </form>
  );
}
