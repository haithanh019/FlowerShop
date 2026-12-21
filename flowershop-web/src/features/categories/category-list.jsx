"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import PageTitle from "@/components/ui/page-title";
import CategoryCard from "@/features/categories/category-card";
import CategoryCardSkeleton from "@/features/categories/category-card-skeleton";
import { useCategories } from "@/features/categories/use-categories";
import { CATEGORY_MAX_PAGE, CATEGORY_PAGE_SIZE } from "@/features/categories/category-service";
import { getPagination } from "@/utils/pagination";

const SKELETON_COUNT = 8;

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
      className="mx-auto w-full max-w-content px-2 py-4 sm:px-6 sm:py-6"
    >
      <div className="rounded-control bg-surface px-4 py-4 sm:px-6">
        <PageTitle id="categories-title">Danh mục sản phẩm</PageTitle>
        <p className="mt-1 text-sm leading-relaxed text-muted sm:text-base">
          Khám phá các danh mục để tìm những sản phẩm phù hợp với dịp tặng và người bạn trân quý.
        </p>
      </div>

      {query.isPending && (
        <div role="status" className="mt-3 sm:mt-4">
          <span className="sr-only">Đang tải danh mục...</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
            {Array.from({ length: SKELETON_COUNT }, (_, index) => (
              <CategoryCardSkeleton key={index} />
            ))}
          </div>
        </div>
      )}

      {query.isError && (
        <div className="mt-3 sm:mt-4">
          <ErrorState
            error={query.error}
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        </div>
      )}

      {query.isSuccess && query.data.items.length === 0 && (
        <div className="mt-3 sm:mt-4">
          <EmptyState
            title="Chưa có danh mục"
            description="Các danh mục sẽ được cập nhật tại đây. Vui lòng quay lại sau."
          />
        </div>
      )}

      {query.isSuccess && query.data.items.length > 0 && (
        <>
          <div className="mt-3 sm:mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
            {query.data.items.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
          </div>
          {pagination?.totalPages > 1 && (
            <nav
              aria-label="Phân trang danh mục"
              className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center gap-3"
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
