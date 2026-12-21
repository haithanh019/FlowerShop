"use client";

import PanelSection from "@/components/common/panel-section";
import ProductRow from "@/features/products/product-row";
import { useProducts } from "@/features/products/use-products";

const COUNT = 6;

export default function HomeTopRated() {
  const { data } = useProducts({ sort: "rating-desc", inStock: true, pageSize: COUNT });
  const items = (data?.items ?? []).filter(({ averageRating }) => averageRating !== null);
  if (!items.length) return null;

  return (
    <PanelSection
      id="top-rated-title"
      title="Được đánh giá cao"
      href="/products?sort=rating-desc"
      linkLabel="Xem tất cả"
    >
      <ProductRow products={items} />
    </PanelSection>
  );
}
