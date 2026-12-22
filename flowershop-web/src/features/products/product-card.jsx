import Link from "next/link";
import Badge from "@/components/ui/badge";
import QuickAdd from "@/features/cart/quick-add";
import { ProductRating } from "@/features/products/product-facts";
import ProductPhoto from "@/features/products/product-photo";
import { formatCurrency } from "@/utils/currency";

export default function ProductCard({ product, headingLevel: Heading = "h2" }) {
  return (
    <article className="group relative flex h-full min-w-0 animate-appear flex-col">
      <div className="relative">
        <ProductPhoto productId={product.id} />
        {!product.isInStock && <Badge className="absolute top-2 left-2">Hết hàng</Badge>}
        <QuickAdd product={product} />
      </div>
      <Heading className="mt-2 line-clamp-2 text-sm font-medium wrap-break-word text-foreground sm:text-base">
        {/* The stretched link makes the whole card clickable with a single tab stop. */}
        <Link
          href={`/products/${encodeURIComponent(product.slug)}`}
          className="rounded-sm after:absolute after:inset-0 after:rounded-control group-hover:text-primary"
        >
          {product.name}
        </Link>
      </Heading>
      <p className="mt-0.5 font-semibold wrap-break-word text-foreground sm:text-lg">
        {formatCurrency(product.price)}
      </p>
      {product.averageRating !== null && (
        <ProductRating product={product} className="mt-0.5 text-xs text-muted" />
      )}
    </article>
  );
}
