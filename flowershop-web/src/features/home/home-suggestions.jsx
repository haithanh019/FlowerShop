"use client";

import { useState } from "react";
import ErrorState from "@/components/common/error-state";
import ButtonLink from "@/components/ui/button-link";
import { buildProductsHref } from "@/features/products/product-params";
import ProductTiles from "@/features/products/product-tiles";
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
        <div aria-busy={query.isPending || undefined} className="mt-2">
          <ProductTiles
            products={query.data?.items}
            skeletons={COUNT}
            headingLevel="h3"
            className="lg:grid-cols-6"
          />
        </div>
      )}
      <div className="mt-6 text-center">
        <ButtonLink
          href={buildProductsHref("/products", { sort, inStock: true })}
          variant="secondary"
          className="w-full max-w-sm"
        >
          Xem thêm sản phẩm
        </ButtonLink>
      </div>
    </section>
  );
}
