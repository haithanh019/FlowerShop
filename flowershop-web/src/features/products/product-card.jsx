import Link from "next/link";
import Badge from "@/components/ui/badge";
import { ProductRating } from "@/features/products/product-facts";
import ProductPhoto from "@/features/products/product-photo";
import { formatCurrency } from "@/utils/currency";

export default function ProductCard({ product, headingLevel: Heading = "h2" }) {
  return (
    <article className="group relative flex animate-appear h-full min-w-0 flex-col">
      <ProductPhoto productId={product.id} />
      {!product.isInStock && <Badge className="absolute top-3 left-3">Hết hàng</Badge>}
      <Heading className="mt-4 text-sm font-medium text-foreground sm:text-base wrap-break-word">
        {/* The stretched link makes the whole card clickable with a single tab stop. */}
        <Link
          href={`/products/${encodeURIComponent(product.slug)}`}
          className="rounded-sm after:absolute after:inset-0 after:rounded-control group-hover:text-primary"
        >
          {product.name}
        </Link>
      </Heading>
      <p className="mt-1 font-semibold text-primary wrap-break-word sm:text-lg">
        {formatCurrency(product.price)}
      </p>
      {product.averageRating !== null && (
        <ProductRating product={product} className="mt-1 text-xs text-muted" />
      )}
    </article>
  );
}
