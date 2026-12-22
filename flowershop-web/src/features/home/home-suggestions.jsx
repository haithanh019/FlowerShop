"use client";

import { useState } from "react";
import ErrorState from "@/components/common/error-state";
import ButtonLink from "@/components/ui/button-link";
import SectionTitle from "@/components/ui/section-title";
import { buildProductsHref } from "@/features/products/product-params";
import ProductTiles from "@/features/products/product-tiles";
import { useProducts } from "@/features/products/use-products";
import { cn } from "@/utils/cn";

const COUNT = 8;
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
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <SectionTitle id="suggestions-title">Gợi ý hôm nay</SectionTitle>
        <div role="group" aria-label="Sắp xếp gợi ý" className="flex gap-1.5">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === sort}
              onClick={() => setSort(value)}
              className={cn(
                "min-h-10 rounded-full border px-4 text-sm font-medium",
                value === sort
                  ? "border-foreground bg-foreground text-surface"
                  : "border-border text-foreground hover:border-primary hover:text-primary",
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
        <div aria-busy={query.isPending || undefined}>
          <ProductTiles
            products={query.data?.items}
            skeletons={COUNT}
            headingLevel="h3"
            className="sm:grid-cols-4"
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
