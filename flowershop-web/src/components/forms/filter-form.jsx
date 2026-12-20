"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import { buildListHref } from "@/utils/list-href";

// Uncontrolled fields named after the URL parameters. A new filter always starts at page 1.
export default function FilterForm({ path, filters, children }) {
  const router = useRouter();
  const active = Object.values(filters).some((value) => value !== undefined);

  function handleSubmit(event) {
    event.preventDefault();
    const values = [...new FormData(event.currentTarget)].map(([name, text]) => [
      name,
      text.trim(),
    ]);
    router.push(buildListHref(path, Object.fromEntries(values)));
  }

  return (
    <form
      // Follow the URL, so back and forward navigation also updates the fields.
      key={JSON.stringify(filters)}
      role="search"
      onSubmit={handleSubmit}
      className="mb-6 grid items-end gap-4 rounded-panel border border-border bg-surface p-4 sm:grid-cols-2 xl:grid-cols-3"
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
    </form>
  );
}
