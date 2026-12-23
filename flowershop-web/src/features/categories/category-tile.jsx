"use client";

import Link from "next/link";
import ProductPhoto from "@/features/products/product-photo";
import { useProducts } from "@/features/products/use-products";

export const CATEGORY_TILE_CLASSES =
  "group grid w-20 content-start justify-items-center gap-1.5 rounded-control p-1 text-center text-xs font-medium wrap-break-word text-foreground hover:text-primary sm:w-28 sm:gap-2.5 sm:text-base";
export const CATEGORY_PICTURE_CLASSES =
  "aspect-square w-16 overflow-hidden rounded-full ring-2 ring-transparent group-hover:ring-primary sm:w-24";

// Categories have no picture of their own: the newest product of the category stands for it. One
// without products is left out.
export default function CategoryTile({ category }) {
  const { data } = useProducts({ categoryId: category.id, pageSize: 1 });
  const product = data?.items[0];
  if (!product) return null;

  return (
    <li className="shrink-0">
      <Link
        href={`/categories/${encodeURIComponent(category.slug)}`}
        className={CATEGORY_TILE_CLASSES}
      >
        <span className={`${CATEGORY_PICTURE_CLASSES} block`}>
          <ProductPhoto productId={product.id} sizes="6rem" />
        </span>
        {category.name}
      </Link>
    </li>
  );
}
