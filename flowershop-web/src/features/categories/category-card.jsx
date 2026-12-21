"use client";

import Link from "next/link";
import ProductArtwork from "@/features/products/product-artwork";
import ProductPhoto from "@/features/products/product-photo";
import { useProducts } from "@/features/products/use-products";

// Like CategoryTile, with the description, and shown also while the category has no flowers.
export default function CategoryCard({ category }) {
  const { data } = useProducts({ categoryId: category.id, pageSize: 1 });
  const product = data?.items[0];

  return (
    <article className="group relative min-w-0 rounded-control border border-transparent bg-surface p-2 pb-4 hover:border-primary hover:shadow-panel">
      {product ? <ProductPhoto productId={product.id} /> : <ProductArtwork />}
      <h2 className="mt-3 px-1 font-display text-lg font-semibold text-foreground wrap-break-word sm:text-xl">
        <Link
          href={`/categories/${encodeURIComponent(category.slug)}`}
          className="rounded-sm after:absolute after:inset-0 group-hover:text-primary"
        >
          {category.name}
        </Link>
      </h2>
      <p className="mt-1 line-clamp-2 px-1 text-sm leading-relaxed text-muted wrap-break-word">
        {category.description || "Khám phá các sản phẩm thuộc danh mục này."}
      </p>
    </article>
  );
}
