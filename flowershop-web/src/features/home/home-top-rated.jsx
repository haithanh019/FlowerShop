"use client";

import HomeSection from "@/features/home/home-section";
import ProductCard from "@/features/products/product-card";
import { useProducts } from "@/features/products/use-products";

const COUNT = 6;

export default function HomeTopRated() {
  const { data } = useProducts({ sort: "rating-desc", inStock: true, pageSize: COUNT });
  const items = (data?.items ?? []).filter(({ averageRating }) => averageRating !== null);
  if (!items.length) return null;

  return (
    <HomeSection
      id="top-rated-title"
      title="Được đánh giá cao"
      href="/products?sort=rating-desc"
      linkLabel="Xem tất cả"
    >
      <ul className="flex snap-x scroll-px-4 gap-3 overflow-x-auto p-4 sm:gap-4 sm:p-5 lg:grid lg:grid-cols-6">
        {items.map((product) => (
          <li key={product.id} className="w-36 shrink-0 snap-start sm:w-44 lg:w-auto">
            <ProductCard product={product} headingLevel="h3" />
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}
