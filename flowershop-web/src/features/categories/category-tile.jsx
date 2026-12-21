"use client";

import Link from "next/link";
import ProductPhoto from "@/features/products/product-photo";
import { useProducts } from "@/features/products/use-products";

// Categories have no picture of their own: the newest flower of the category stands for it.
export default function CategoryTile({ category }) {
  const { data } = useProducts({ categoryId: category.id, pageSize: 1 });
  const product = data?.items[0];
  if (!product) return null;

  return (
    <li className="min-w-0">
      <Link
        href={`/categories/${encodeURIComponent(category.slug)}`}
        className="group grid h-full content-start justify-items-center gap-3 rounded-control p-2 text-center text-sm font-medium wrap-break-word text-foreground hover:text-primary sm:text-base"
      >
        <span className="block aspect-square w-20 overflow-hidden rounded-full ring-2 ring-blush group-hover:ring-primary sm:w-28">
          <ProductPhoto productId={product.id} />
        </span>
        {category.name}
      </Link>
    </li>
  );
}
