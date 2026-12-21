import Link from "next/link";
import Icon from "@/components/ui/icon";

// One white panel of the home page: a title line, then the content.
export default function HomeSection({ id, title, href, linkLabel, children }) {
  return (
    <section aria-labelledby={id} className="rounded-control bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-x-4 border-b border-border px-4 py-2 sm:px-5">
        <h2 id={id} className="py-2 font-display text-lg font-semibold text-primary sm:text-2xl">
          {title}
        </h2>
        <Link
          href={href}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          {linkLabel} <Icon name="chevron" className="size-4" />
        </Link>
      </div>
      {children}
    </section>
  );
}
