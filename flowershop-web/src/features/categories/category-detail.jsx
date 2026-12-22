"use client";

import Link from "next/link";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import PageTitle from "@/components/ui/page-title";
import { CategoryNotFound } from "@/features/catalog/catalog-not-found";
import ProductGrid from "@/features/products/product-grid";
import { useCategoryBySlug } from "@/features/categories/use-categories";

export default function CategoryDetail({ slug, page, initialCategory }) {
  const query = useCategoryBySlug(slug, initialCategory);

  if (query.isPending) {
    return (
      <LoadingState label="Đang tải thông tin danh mục..." className="mx-auto mt-8 max-w-content" />
    );
  }

  if (query.isError) {
    return (
      <div className="mx-auto mt-8 max-w-content px-4 sm:px-6">
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      </div>
    );
  }

  if (!query.data) {
    return (
      <div className="mx-auto mt-8 max-w-content px-4 sm:px-6">
        <CategoryNotFound />
      </div>
    );
  }

  return (
    <article className="mx-auto w-full max-w-content px-2 py-4 sm:px-6 sm:py-6">
      <nav aria-label="Đường dẫn" className="px-2 text-sm text-muted sm:px-0">
        <Link
          href="/categories"
          className="rounded-sm underline underline-offset-4 hover:text-primary"
        >
          Danh mục
        </Link>
        <span aria-hidden="true" className="mx-2">
          /
        </span>
        <span aria-current="page" className="break-words text-foreground">
          {query.data.name}
        </span>
      </nav>
      <header className="mt-3 rounded-control bg-surface px-4 py-4 sm:px-6">
        <PageTitle>{query.data.name}</PageTitle>
        {query.data.description && (
          <p className="mt-1 text-sm leading-relaxed text-muted sm:text-base">
            {query.data.description}
          </p>
        )}
      </header>
      <section aria-labelledby="category-products-title" className="mt-4">
        <h2 id="category-products-title" className="sr-only">
          Sản phẩm thuộc danh mục
        </h2>
        <div>
          <ProductGrid
            basePath={`/categories/${encodeURIComponent(query.data.slug)}`}
            criteria={page ? { page } : {}}
            categoryId={query.data.id}
            headingLevel="h3"
            className="sm:grid-cols-3 lg:grid-cols-4"
          />
        </div>
      </section>
    </article>
  );
}
