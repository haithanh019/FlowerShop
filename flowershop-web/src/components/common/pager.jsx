import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";

// hrefFor keeps the page in the URL; onPageChange is for lists that share a page.
export default function Pager({ label, page, totalPages, hrefFor, onPageChange }) {
  if (totalPages <= 1) return null;

  function renderStep(target, text) {
    return hrefFor ? (
      <ButtonLink href={hrefFor(target)} prefetch={false} variant="secondary">
        {text}
      </ButtonLink>
    ) : (
      <Button variant="secondary" onClick={() => onPageChange(target)}>
        {text}
      </Button>
    );
  }

  return (
    <nav aria-label={label} className="mt-10 flex flex-wrap items-center justify-center gap-3">
      {page > 1 && renderStep(page - 1, "Trang trước")}
      <span className="text-sm text-muted">
        Trang {page} / {totalPages}
      </span>
      {page < totalPages && renderStep(page + 1, "Trang tiếp theo")}
    </nav>
  );
}
