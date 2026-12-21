"use client";

import { useState } from "react";
import ErrorState from "@/components/common/error-state";
import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import ButtonLink from "@/components/ui/button-link";
import ProductCard from "@/features/products/product-card";
import { buildProductsHref } from "@/features/products/product-params";
import { useProducts } from "@/features/products/use-products";
import { cn } from "@/utils/cn";

const COUNT = 18;
const TABS = [
  ["newest", "Mới nhất"],
  ["price-asc", "Giá tốt"],
  ["price-desc", "Cao cấp"],
];

export default function HomeSuggestions() {
  const [sort, setSort] = useState("newest");
  const query = useProducts({ sort, inStock: true, pageSize: COUNT });
  if (query.isSuccess && !query.data.items.length) return null;

  return (
    <section aria-labelledby="suggestions-title">
      <div className="flex flex-wrap items-center justify-between gap-x-6 rounded-control border-b-4 border-primary bg-surface px-4 pt-3 sm:px-5">
        <h2
          id="suggestions-title"
          className="pb-3 font-display text-xl font-semibold text-primary sm:text-2xl"
        >
          Gợi ý hôm nay
        </h2>
        <div role="group" aria-label="Sắp xếp gợi ý" className="flex gap-1 pb-3">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === sort}
              onClick={() => setSort(value)}
              className={cn(
                "min-h-10 rounded-full px-4 text-sm font-medium",
                value === sort
                  ? "bg-primary text-on-primary"
                  : "text-foreground hover:bg-blush hover:text-primary",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <ul
          aria-busy={query.isPending || undefined}
          className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
        >
          {(query.data?.items ?? Array.from({ length: COUNT })).map((product, index) => (
            <li
              key={product?.id ?? index}
              className="min-w-0 rounded-control border border-transparent bg-surface p-2 pb-4 transition-[border-color,translate,box-shadow] duration-(--motion-duration-fast) hover:border-primary hover:shadow-panel motion-safe:hover:-translate-y-0.5"
            >
              {product ? (
                <ProductCard product={product} headingLevel="h3" />
              ) : (
                <ProductCardSkeleton />
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 text-center">
        <ButtonLink
          href={buildProductsHref("/products", { sort, inStock: true })}
          variant="secondary"
          className="w-full max-w-sm"
        >
          Xem thêm hoa
        </ButtonLink>
      </div>
    </section>
  );
}
