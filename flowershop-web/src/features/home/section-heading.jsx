import Link from "next/link";

export default function SectionHeading({ id, title, href, linkLabel }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-1">
      <h2 id={id} className="font-display text-3xl font-semibold text-foreground sm:text-4xl">
        {title}
      </h2>
      <Link
        href={href}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        {linkLabel} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
