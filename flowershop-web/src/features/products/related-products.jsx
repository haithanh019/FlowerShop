"use client";

import ProductTiles from "@/features/products/product-tiles";
import { useProducts } from "@/features/products/use-products";

const COUNT = 6;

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
    <section aria-labelledby="related-products-title" className="mt-4 sm:mt-5">
      <h2
        id="related-products-title"
        className="rounded-control border-b-4 border-primary bg-surface px-4 py-3 font-display text-lg font-semibold text-primary sm:px-5 sm:text-2xl"
      >
        Sản phẩm cùng danh mục
      </h2>
      <ProductTiles products={items} headingLevel="h3" className="mt-2 lg:grid-cols-6" />
    </section>
  );
}
