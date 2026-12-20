"use client";

import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import ProductCard from "@/features/products/product-card";
import { useProducts } from "@/features/products/use-products";
import SectionHeading from "@/features/home/section-heading";

const COUNT = 4;

// An addition to the page only: without products, or when they cannot be read, nothing is shown.
export default function HomeNewProducts() {
  const { data, isPending } = useProducts({ pageSize: COUNT, inStock: true });
  if (!isPending && !data?.items.length) return null;

  return (
    <section aria-labelledby="new-products-title">
      <SectionHeading
        id="new-products-title"
        title="Hoa mới về"
        href="/products"
        linkLabel="Xem tất cả hoa"
      />
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
        {isPending
          ? Array.from({ length: COUNT }, (_, index) => (
              <li key={index}>
                <ProductCardSkeleton />
              </li>
            ))
          : data.items.map((product) => (
              <li key={product.id} className="min-w-0">
                <ProductCard product={product} headingLevel="h3" />
              </li>
            ))}
      </ul>
    </section>
  );
}
