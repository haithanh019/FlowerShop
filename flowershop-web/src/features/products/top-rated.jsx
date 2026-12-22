"use client";

import PanelSection from "@/components/common/panel-section";
import ProductTiles from "@/features/products/product-tiles";
import { useProducts } from "@/features/products/use-products";

const COUNT = 4;

// ratedOnly leaves out products without a review, which come last in this order.
export default function TopRated({ title, ratedOnly = false }) {
  const { data } = useProducts({ sort: "rating-desc", inStock: true, pageSize: COUNT });
  const items = (data?.items ?? []).filter(
    ({ averageRating }) => !ratedOnly || averageRating !== null,
  );
  if (!items.length) return null;

  return (
    <PanelSection
      id="top-rated-title"
      title={title}
      href="/products?sort=rating-desc"
      linkLabel="Xem tất cả"
    >
      <ProductTiles products={items} headingLevel="h3" className="sm:grid-cols-4" />
    </PanelSection>
  );
}
