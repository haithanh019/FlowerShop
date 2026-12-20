"use client";

import Link from "next/link";
import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import ProductCard from "@/features/products/product-card";
import { useProducts } from "@/features/products/use-products";

const COUNT = 4;

// An addition to the page only: without products, or when they cannot be read, nothing is shown.
export default function HomeNewProducts() {
  const { data, isPending } = useProducts({ pageSize: COUNT, inStock: true });
  if (!isPending && !data?.items.length) return null;

  return (
    <section aria-labelledby="new-products-title" className="mt-10 sm:mt-14">
      <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
        <h2 id="new-products-title" className="font-display text-3xl font-semibold text-foreground">
          Hoa mới về
        </h2>
        <Link
          href="/products"
          className="inline-flex min-h-11 items-center font-semibold text-primary underline"
        >
          Xem tất cả hoa
        </Link>
      </div>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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
