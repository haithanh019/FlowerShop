import Link from "next/link";
import { ProductRating, ProductStock } from "@/features/products/product-facts";
import ProductPhoto from "@/features/products/product-photo";
import { formatCurrency } from "@/utils/currency";

export default function ProductCard({ product, headingLevel: Heading = "h2" }) {
  return (
    <article className="relative flex h-full min-w-0 flex-col rounded-panel border border-border bg-surface p-3 shadow-panel transition-colors duration-(--motion-duration-fast) hover:border-primary/50">
      <ProductPhoto productId={product.id} />
      <Heading className="mt-3 text-sm font-semibold text-foreground sm:text-base wrap-break-word">
        {/* The stretched link makes the whole card clickable with a single tab stop. */}
        <Link
          href={`/products/${encodeURIComponent(product.slug)}`}
          className="rounded-sm after:absolute after:inset-0 after:rounded-panel hover:underline"
        >
          {product.name}
        </Link>
      </Heading>
      <ProductRating product={product} className="mt-1 flex-1 text-xs text-muted" />
      <p className="mt-3 font-semibold text-primary wrap-break-word sm:text-lg">
        {formatCurrency(product.price)}
      </p>
      <ProductStock product={product} className="mt-2 self-start" />
    </article>
  );
}
