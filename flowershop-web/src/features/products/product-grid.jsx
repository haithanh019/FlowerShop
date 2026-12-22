"use client";

import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import Pager from "@/components/common/pager";
import ButtonLink from "@/components/ui/button-link";
import { buildProductsHref } from "@/features/products/product-params";
import { PRODUCT_MAX_PAGE, PRODUCT_PAGE_SIZE } from "@/features/products/product-service";
import ProductTiles from "@/features/products/product-tiles";
import TopRated from "@/features/products/top-rated";
import { useProducts } from "@/features/products/use-products";
import { getPagination } from "@/utils/pagination";

const SKELETON_COUNT = 8;

// criteria mirrors the URL of basePath; categoryId is a fixed scope that is not part of the query string.
export default function ProductGrid({
  basePath,
  criteria = {},
  categoryId,
  headingLevel,
  className,
}) {
  const query = useProducts(categoryId ? { ...criteria, categoryId } : criteria);
  const { page = 1, ...filters } = criteria;
  const pageHref = (target) => buildProductsHref(basePath, { ...filters, page: target });

  if (query.isPending) {
    return (
      <div role="status">
        <span className="sr-only">Đang tải sản phẩm...</span>
        <ProductTiles skeletons={SKELETON_COUNT} className={className} />
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  const { items, totalCount } = query.data;
  if (items.length === 0 && page > 1) {
    return (
      <EmptyState
        title="Trang này không có sản phẩm"
        description="Danh sách sản phẩm có thể đã thay đổi."
        action={
          <ButtonLink href={pageHref(1)} variant="secondary">
            Về trang đầu
          </ButtonLink>
        }
      />
    );
  }
  if (items.length === 0) {
    const filtered = Object.keys(filters).some((name) => name !== "sort");
    if (!filtered) {
      return (
        <EmptyState
          title="Chưa có sản phẩm"
          description="Các sản phẩm sẽ được cập nhật tại đây. Vui lòng quay lại sau."
        />
      );
    }
    const { search, sort, ...choices } = filters;
    return (
      <>
        <EmptyState
          title="Không tìm thấy sản phẩm phù hợp"
          description="Hãy thử từ khóa hoặc bộ lọc khác."
          action={
            Object.keys(choices).length > 0 && (
              <ButtonLink href={buildProductsHref(basePath, { search, sort })} variant="secondary">
                Bỏ bộ lọc
              </ButtonLink>
            )
          }
        />
        <TopRated title="Có thể bạn sẽ thích" />
      </>
    );
  }

  const first = (page - 1) * PRODUCT_PAGE_SIZE + 1;
  const { totalPages } = getPagination({
    page,
    pageSize: PRODUCT_PAGE_SIZE,
    totalCount,
  });

  return (
    <>
      <p className="mb-3 text-sm text-muted">
        Hiển thị {first}–{first + items.length - 1} trên {totalCount} sản phẩm
      </p>
      <ProductTiles
        products={items}
        label="Danh sách sản phẩm"
        headingLevel={headingLevel}
        className={className}
      />
      <Pager
        label="Phân trang sản phẩm"
        page={page}
        totalPages={Math.min(totalPages, PRODUCT_MAX_PAGE)}
        hrefFor={pageHref}
      />
    </>
  );
}
