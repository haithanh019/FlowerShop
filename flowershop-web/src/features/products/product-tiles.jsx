import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import ProductCard from "@/features/products/product-card";
import { cn } from "@/utils/cn";

// White cards on the page background. Without products, as many skeletons as asked for.
export default function ProductTiles({ products, skeletons, label, headingLevel, className }) {
  return (
    <ul
      aria-label={label}
      aria-hidden={products ? undefined : true}
      className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3", className)}
    >
      {(products ?? Array.from({ length: skeletons })).map((product, index) => (
        <li
          key={product?.id ?? index}
          className="reveal min-w-0 rounded-control border border-transparent bg-surface p-2 pb-4 transition-[border-color,translate,scale,box-shadow] duration-(--motion-duration-normal) ease-brand hover:border-primary hover:shadow-panel motion-safe:hover:-translate-y-1 motion-safe:active:scale-99"
        >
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
