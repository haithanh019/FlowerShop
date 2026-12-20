"use client";

import ProductCard from "@/features/products/product-card";
import { useProducts } from "@/features/products/use-products";

const COUNT = 4;

// One more than shown, because the current product may be among them.
export default function RelatedProducts({ product }) {
  const { data } = useProducts({
    categoryId: product.categoryId,
    inStock: true,
    pageSize: COUNT + 1,
  });
  const items = (data?.items ?? []).filter(({ id }) => id !== product.id).slice(0, COUNT);
  if (!items.length) return null;

  return (
    <section aria-labelledby="related-products-title" className="mt-16 sm:mt-20">
      <h2
        id="related-products-title"
        className="font-display text-2xl font-semibold text-foreground sm:text-3xl"
      >
        Hoa cùng danh mục
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
        {items.map((item) => (
          <li key={item.id} className="min-w-0">
            <ProductCard product={item} headingLevel="h3" />
          </li>
        ))}
      </ul>
    </section>
  );
}
