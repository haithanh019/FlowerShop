"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import CategoryCard from "@/features/categories/category-card";
import CategoryCardSkeleton from "@/features/categories/category-card-skeleton";
import { useCategories } from "@/features/categories/use-categories";
import { CATEGORY_MAX_PAGE, CATEGORY_PAGE_SIZE } from "@/features/categories/category-service";
import { getPagination } from "@/utils/pagination";

const SKELETON_COUNT = 6;

export default function CategoryList() {
  const [page, setPage] = useState(1);
  const query = useCategories({ page, pageSize: CATEGORY_PAGE_SIZE });
  const pagination = query.isSuccess
    ? getPagination({
        page,
        pageSize: CATEGORY_PAGE_SIZE,
        totalCount: query.data.totalCount,
      })
    : null;
  const canGoNext = Boolean(pagination?.hasNext && page < CATEGORY_MAX_PAGE);

  return (
    <section
      aria-labelledby="categories-title"
      className="mx-auto w-full max-w-content px-4 py-8 sm:px-6 sm:py-12"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          FlowerShop · Khám phá
        </p>
        <h1
          id="categories-title"
          className="mt-3 font-display text-3xl font-semibold text-primary sm:text-4xl"
        >
          Danh mục hoa
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          Khám phá các danh mục để tìm những sản phẩm phù hợp với dịp tặng và người bạn trân quý.
        </p>
      </div>

      {query.isPending && (
        <div role="status" className="mt-8">
          <span className="sr-only">Đang tải danh mục...</span>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: SKELETON_COUNT }, (_, index) => (
              <CategoryCardSkeleton key={index} />
            ))}
          </div>
        </div>
      )}

      {query.isError && (
        <div className="mt-8">
          <ErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        </div>
      )}

      {query.isSuccess && query.data.items.length === 0 && (
        <div className="mt-8">
          <EmptyState
            title="Chưa có danh mục"
            description="Các danh mục hoa sẽ được cập nhật tại đây. Vui lòng quay lại sau."
          />
        </div>
      )}

      {query.isSuccess && query.data.items.length > 0 && (
        <>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {query.data.items.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
          {pagination?.totalPages > 1 && (
            <nav
              aria-label="Phân trang danh mục"
              className="mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <Button
                variant="secondary"
                size="sm"
                disabled={!pagination.hasPrevious || query.isFetching}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Trang trước
              </Button>
              <span aria-live="polite" className="text-sm text-muted">
                Trang {pagination.page} / {pagination.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={!canGoNext || query.isFetching}
                onClick={() => setPage((current) => current + 1)}
              >
                Trang tiếp theo
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
