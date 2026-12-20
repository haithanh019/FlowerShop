import Link from "next/link";

export default function CategoryCard({ category }) {
  const href = `/categories/${encodeURIComponent(category.slug)}`;

  return (
    <article className="flex min-w-0 flex-col rounded-panel border border-border bg-surface p-5 shadow-panel transition-colors duration-(--motion-duration-fast) hover:border-primary/50 sm:p-6">
      <p className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">Danh mục</p>
      <h2 className="mt-3 font-display text-xl font-semibold text-primary wrap-break-word">
        <Link href={href} className="rounded-sm hover:underline focus-visible:outline-2">
          {category.name}
        </Link>
      </h2>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted wrap-break-word">
        {category.description || "Khám phá các sản phẩm thuộc danh mục này."}
      </p>
      <Link
        href={href}
        aria-label={`Khám phá danh mục ${category.name}`}
        className="mt-5 inline-flex min-h-11 items-center gap-2 self-start rounded-control text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2"
      >
        Khám phá danh mục
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
        >
          <path d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
      </Link>
    </article>
  );
}
