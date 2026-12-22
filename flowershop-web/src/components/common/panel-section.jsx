import Link from "next/link";
import Icon from "@/components/ui/icon";
import SectionTitle from "@/components/ui/section-title";
import { cn } from "@/utils/cn";

// A part of a page: a title line with a link or another action, then the content.
export default function PanelSection({ id, title, href, linkLabel, action, className, children }) {
  return (
    <section aria-labelledby={id} className={cn("reveal", className)}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 sm:mb-3">
        <SectionTitle id={id}>{title}</SectionTitle>
        {action ?? (
          <Link
            href={href}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            {linkLabel} <Icon name="chevron" className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
