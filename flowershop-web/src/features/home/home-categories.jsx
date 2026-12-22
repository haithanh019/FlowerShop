"use client";

import Link from "next/link";
import Icon from "@/components/ui/icon";
import CategoryTile, {
  CATEGORY_PICTURE_CLASSES,
  CATEGORY_TILE_CLASSES,
} from "@/features/categories/category-tile";
import { useCategories } from "@/features/categories/use-categories";

const COUNT = 10;

// An addition that is left out when there is nothing to show. The pictures explain themselves, so
// the title is only for screen readers.
export default function HomeCategories() {
  const { data } = useCategories({ pageSize: COUNT });
  if (!data?.items.length) return null;

  return (
    <section aria-labelledby="home-categories-title">
      <h2 id="home-categories-title" className="sr-only">
        Danh mục sản phẩm
      </h2>
      <ul className="flex scroll-px-4 gap-1 overflow-x-auto max-sm:-mx-4 max-sm:px-2 sm:flex-wrap sm:justify-center sm:gap-4 lg:gap-8">
        {data.items.map((category) => (
          <CategoryTile key={category.id} category={category} />
        ))}
        <li>
          <Link href="/categories" className={CATEGORY_TILE_CLASSES}>
            <span
              className={`${CATEGORY_PICTURE_CLASSES} grid place-items-center bg-blush text-primary`}
            >
              <Icon name="grid" className="size-6 sm:size-8" />
            </span>
            Tất cả
          </Link>
        </li>
      </ul>
    </section>
  );
}
