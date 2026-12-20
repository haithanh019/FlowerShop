"use client";

import CategoryTile from "@/features/categories/category-tile";
import { useCategories } from "@/features/categories/use-categories";
import SectionHeading from "@/features/home/section-heading";

const COUNT = 8;

// Like the newest products: an addition that is left out when there is nothing to show.
export default function HomeCategories() {
  const { data } = useCategories({ pageSize: COUNT });
  if (!data?.items.length) return null;

  return (
    <section aria-labelledby="home-categories-title">
      <SectionHeading
        id="home-categories-title"
        title="Tìm bó hoa phù hợp"
        href="/categories"
        linkLabel="Tất cả danh mục"
      />
      <ul className="-mx-4 mt-6 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0">
        {data.items.map((category) => (
          <CategoryTile
            key={category.id}
            category={category}
            headingLevel="h3"
            className="w-44 shrink-0 snap-start sm:w-52 lg:shrink lg:grow"
          />
        ))}
      </ul>
    </section>
  );
}
