"use client";

import CategoryTile from "@/features/categories/category-tile";
import { useCategories } from "@/features/categories/use-categories";
import HomeSection from "@/features/home/home-section";

const COUNT = 10;

// An addition that is left out when there is nothing to show.
export default function HomeCategories() {
  const { data } = useCategories({ pageSize: COUNT });
  if (!data?.items.length) return null;

  return (
    <HomeSection
      id="home-categories-title"
      title="Danh mục hoa"
      href="/categories"
      linkLabel="Tất cả danh mục"
    >
      <ul className="grid grid-cols-3 gap-y-2 p-2 sm:grid-cols-5 sm:p-4">
        {data.items.map((category) => (
          <CategoryTile key={category.id} category={category} />
        ))}
      </ul>
    </HomeSection>
  );
}
