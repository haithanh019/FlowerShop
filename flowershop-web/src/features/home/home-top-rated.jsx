"use client";

import PanelSection from "@/components/common/panel-section";
import ProductTiles from "@/features/products/product-tiles";
import { useProducts } from "@/features/products/use-products";

const COUNT = 4;

export default function HomeTopRated() {
  const { data } = useProducts({ sort: "rating-desc", inStock: true, pageSize: COUNT });
  const items = (data?.items ?? []).filter(({ averageRating }) => averageRating !== null);
  if (!items.length) return null;

  return (
    <PanelSection
      id="top-rated-title"
      title="Khách khen nhiều"
      href="/products?sort=rating-desc"
      linkLabel="Xem tất cả"
    >
      <ProductTiles products={items} headingLevel="h3" className="sm:grid-cols-4" />
    </PanelSection>
  );
}
