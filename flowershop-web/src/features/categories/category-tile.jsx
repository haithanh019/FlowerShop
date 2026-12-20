"use client";

import Link from "next/link";
import ProductPhoto from "@/features/products/product-photo";
import { useProducts } from "@/features/products/use-products";

// Categories have no picture of their own: the newest flower of the category stands for it.
export default function CategoryTile({ category, headingLevel: Heading = "h2", className }) {
  const { data } = useProducts({ categoryId: category.id, pageSize: 1 });
  const product = data?.items[0];
  if (!product) return null;

  return (
    <li className={className}>
      <article className="group relative overflow-hidden rounded-control">
        <ProductPhoto productId={product.id} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-deep/80 via-deep/10 to-transparent"
        />
        <Heading className="absolute inset-x-0 bottom-0 p-4 font-display text-xl font-semibold text-white sm:p-5 sm:text-2xl wrap-break-word">
          <Link
            href={`/categories/${encodeURIComponent(category.slug)}`}
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-control focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-white"
          >
            {category.name}
          </Link>
        </Heading>
      </article>
    </li>
  );
}
