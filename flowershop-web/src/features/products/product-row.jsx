import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import ProductCard from "@/features/products/product-card";

// Up to six products in one line that scrolls sideways, on phones up to the edge of the screen.
// null is still loading.
export default function ProductRow({ products }) {
  return (
    <ul className="flex snap-x scroll-px-4 gap-3 overflow-x-auto max-sm:-mx-4 max-sm:px-4 sm:gap-4 lg:grid lg:grid-cols-6">
      {products.map((product, index) => (
        <li key={product?.id ?? index} className="w-36 shrink-0 snap-start sm:w-44 lg:w-auto">
          {product ? <ProductCard product={product} headingLevel="h3" /> : <ProductCardSkeleton />}
        </li>
      ))}
    </ul>
  );
}
