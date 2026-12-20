"use client";

import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import Pager from "@/components/common/pager";
import ButtonLink from "@/components/ui/button-link";
import ProductCard from "@/features/products/product-card";
import { buildProductsHref } from "@/features/products/product-params";
import { PRODUCT_MAX_PAGE, PRODUCT_PAGE_SIZE } from "@/features/products/product-service";
import { useProducts } from "@/features/products/use-products";
import { getPagination } from "@/utils/pagination";

const SKELETON_COUNT = 8;
const GRID_CLASSES =
  "grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4";
// criteria mirrors the URL of basePath; categoryId is a fixed scope that is not part of the query string.
export default function ProductGrid({ basePath, criteria = {}, categoryId, headingLevel }) {
  const query = useProducts(categoryId ? { ...criteria, categoryId } : criteria);
  const { page = 1, ...filters } = criteria;
  const pageHref = (target) => buildProductsHref(basePath, { ...filters, page: target });

  if (query.isPending) {
    return (
      <div role="status">
        <span className="sr-only">Đang tải sản phẩm...</span>
        <div className={GRID_CLASSES}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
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
    return (
      <EmptyState
        title={filtered ? "Không tìm thấy sản phẩm phù hợp" : "Chưa có sản phẩm"}
        description={
          filtered
            ? "Hãy thử từ khóa hoặc bộ lọc khác."
            : "Các sản phẩm hoa sẽ được cập nhật tại đây. Vui lòng quay lại sau."
        }
      />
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
      <p className="text-sm text-muted">
        Hiển thị {first}–{first + items.length - 1} trên {totalCount} sản phẩm
      </p>
      <ul className={`mt-4 ${GRID_CLASSES}`}>
        {items.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} headingLevel={headingLevel} />
          </li>
        ))}
      </ul>
      <Pager
        label="Phân trang sản phẩm"
        page={page}
        totalPages={Math.min(totalPages, PRODUCT_MAX_PAGE)}
        hrefFor={pageHref}
      />
    </>
  );
}
