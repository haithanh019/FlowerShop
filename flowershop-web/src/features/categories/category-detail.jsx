"use client";

import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import ProductGrid from "@/features/products/product-grid";
import { useCategoryBySlug } from "@/features/categories/use-categories";

export default function CategoryDetail({ slug, page }) {
  const query = useCategoryBySlug(slug);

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
        <EmptyState
          title="Không tìm thấy danh mục"
          description="Danh mục bạn đang tìm kiếm không tồn tại hoặc đã được cập nhật."
          action={
            <Link
              href="/categories"
              className="inline-flex min-h-11 items-center rounded-control px-4 font-semibold text-primary underline underline-offset-4"
            >
              Quay lại danh mục
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <article className="mx-auto w-full max-w-content px-4 py-8 sm:px-6 sm:py-12">
      <nav aria-label="Đường dẫn" className="text-sm text-muted">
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
      <header className="mt-8 max-w-3xl rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          Danh mục FlowerShop
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-primary sm:text-4xl wrap-break-word">
          {query.data.name}
        </h1>
        {query.data.description && (
          <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
            {query.data.description}
          </p>
        )}
      </header>
      <section aria-labelledby="category-products-title" className="mt-10">
        <h2
          id="category-products-title"
          className="font-display text-2xl font-semibold text-primary"
        >
          Sản phẩm thuộc danh mục
        </h2>
        <div className="mt-4">
          <ProductGrid
            basePath={`/categories/${encodeURIComponent(query.data.slug)}`}
            criteria={page ? { page } : {}}
            categoryId={query.data.id}
            headingLevel="h3"
          />
        </div>
      </section>
    </article>
  );
}
