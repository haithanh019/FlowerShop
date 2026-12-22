"use client";
import SectionTitle from "@/components/ui/section-title";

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
    <section aria-labelledby="related-products-title" className="mt-8 sm:mt-12">
      <SectionTitle id="related-products-title">Sản phẩm cùng danh mục</SectionTitle>
      <ProductTiles
        products={items}
        headingLevel="h3"
        className="mt-3 sm:grid-cols-3 lg:grid-cols-6"
      />
    </section>
  );
}
