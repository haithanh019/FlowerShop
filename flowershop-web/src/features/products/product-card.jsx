import Badge from "@/components/ui/badge";
import { DISPLAY } from "@/constants/display";
import { formatCurrency } from "@/utils/currency";

// No link yet: the /products/[slug] route is added with Product Detail (6.5.7).
export default function ProductCard({ product, headingLevel: Heading = "h2" }) {
  return (
    <article className="flex h-full min-w-0 flex-col rounded-panel border border-border bg-surface p-3 shadow-panel">
      {/* Decorative slot: the product list DTO has no image field (gallery: 6.5.8). */}
      <div
        aria-hidden="true"
        className="grid aspect-square w-full place-items-center rounded-control bg-background text-accent"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-1/3"
        >
          <path d="M12 8C5 1 1 11 8 12c-7 5 2 11 4 4 2 7 11 1 4-4 7-1 3-11-4-4Z" />
          <circle cx="12" cy="12" r="2" />
        </svg>
      </div>
      <Heading className="mt-3 text-sm font-semibold text-foreground sm:text-base wrap-break-word">
        {product.name}
      </Heading>
      <p className="mt-1 flex-1 text-xs text-muted">
        {product.averageRating === null ? (
          "Chưa có đánh giá"
        ) : (
          <>
            <span aria-hidden="true">★ </span>
            {product.averageRating.toLocaleString(DISPLAY.locale)}/5 ({product.reviewCount} đánh
            giá)
          </>
        )}
      </p>
      <p className="mt-3 font-semibold text-primary wrap-break-word sm:text-lg">
        {formatCurrency(product.price)}
      </p>
      <Badge variant={product.isInStock ? "success" : "neutral"} className="mt-2 self-start">
        {product.isInStock ? "Còn hàng" : "Hết hàng"}
      </Badge>
    </article>
  );
}
