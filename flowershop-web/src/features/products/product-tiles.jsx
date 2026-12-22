import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import ProductCard from "@/features/products/product-card";
import { cn } from "@/utils/cn";

// Without products, as many skeletons as asked for.
export default function ProductTiles({ products, skeletons, label, headingLevel, className }) {
  return (
    <ul
      aria-label={label}
      aria-hidden={products ? undefined : true}
      className={cn("grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5 sm:gap-y-8", className)}
    >
      {(products ?? Array.from({ length: skeletons })).map((product, index) => (
        <li key={product?.id ?? index} className="reveal min-w-0">
          {product ? (
            <ProductCard product={product} headingLevel={headingLevel} />
          ) : (
            <ProductCardSkeleton />
          )}
        </li>
      ))}
    </ul>
  );
}
