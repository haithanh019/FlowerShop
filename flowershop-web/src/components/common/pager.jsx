import Link from "next/link";
import Button from "@/components/ui/button";

const LINK_CLASSES =
  "inline-flex min-h-11 items-center rounded-control border border-primary bg-surface px-4 text-sm font-semibold text-primary hover:bg-background";

// hrefFor keeps the page in the URL; onPageChange is for lists that share a page.
export default function Pager({ label, page, totalPages, hrefFor, onPageChange }) {
  if (totalPages <= 1) return null;

  function renderStep(target, text) {
    return hrefFor ? (
      <Link href={hrefFor(target)} prefetch={false} className={LINK_CLASSES}>
        {text}
      </Link>
    ) : (
      <Button variant="secondary" onClick={() => onPageChange(target)}>
        {text}
      </Button>
    );
  }

  return (
    <nav aria-label={label} className="mt-6 flex flex-wrap items-center justify-center gap-3">
      {page > 1 && renderStep(page - 1, "Trang trước")}
      <span className="text-sm text-muted">
        Trang {page} / {totalPages}
      </span>
      {page < totalPages && renderStep(page + 1, "Trang tiếp theo")}
    </nav>
  );
}
