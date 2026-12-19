"use client";

import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import ProductCard from "@/features/products/product-card";
import { useProducts } from "@/features/products/use-products";

const SKELETON_COUNT = 8;
const GRID_CLASSES = "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4";

// Shows the first page only; page controls arrive with filter and sort in 6.5.6.
export default function ProductGrid({ categoryId, search, headingLevel }) {
  const query = useProducts({ categoryId, search });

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
  if (items.length === 0) {
    return (
      <EmptyState
        title={search ? "Không tìm thấy sản phẩm phù hợp" : "Chưa có sản phẩm"}
        description={
          search
            ? "Hãy thử từ khóa khác hoặc ngắn hơn."
            : "Các sản phẩm hoa sẽ được cập nhật tại đây. Vui lòng quay lại sau."
        }
      />
    );
  }

  return (
    <>
      <p className="text-sm text-muted">
        Hiển thị {items.length} trên {totalCount} sản phẩm
      </p>
      <ul className={`mt-4 ${GRID_CLASSES}`}>
        {items.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} headingLevel={headingLevel} />
          </li>
        ))}
      </ul>
    </>
  );
}
