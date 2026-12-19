"use client";

import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import { useCategoryById } from "@/features/categories/use-categories";
import { ProductRating, ProductStock } from "@/features/products/product-facts";
import ProductGallery from "@/features/products/product-gallery";
import { useProductBySlug } from "@/features/products/use-products";
import ProductReviews from "@/features/reviews/product-reviews";
import { formatCurrency } from "@/utils/currency";

// Secondary data: the product stays usable while the category loads or when it fails.
function ProductCategory({ categoryId }) {
  const { data: category } = useCategoryById(categoryId);
  if (!category) return null;
  return (
    <p className="text-sm text-muted">
      Danh mục:{" "}
      <Link
        href={`/categories/${encodeURIComponent(category.slug)}`}
        className="rounded-sm font-semibold text-primary underline underline-offset-4"
      >
        {category.name}
      </Link>
    </p>
  );
}

export default function ProductDetail({ slug }) {
  const query = useProductBySlug(slug);

  if (query.isPending) return <LoadingState label="Đang tải thông tin sản phẩm..." />;

  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  const product = query.data;
  if (!product) {
    return (
      <EmptyState
        title="Không tìm thấy sản phẩm"
        description="Sản phẩm bạn đang tìm không tồn tại hoặc đã ngừng kinh doanh."
        action={
          <Link
            href="/products"
            className="inline-flex min-h-11 items-center rounded-control px-4 font-semibold text-primary underline underline-offset-4"
          >
            Xem tất cả sản phẩm
          </Link>
        }
      />
    );
  }

  return (
    <article>
      <nav aria-label="Đường dẫn" className="text-sm text-muted">
        <Link
          href="/products"
          className="rounded-sm underline underline-offset-4 hover:text-primary"
        >
          Sản phẩm
        </Link>
        <span aria-hidden="true" className="mx-2">
          /
        </span>
        <span aria-current="page" className="text-foreground wrap-break-word">
          {product.name}
        </span>
      </nav>
      <div className="mt-6 grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="min-w-0 rounded-panel border border-border bg-surface p-3 shadow-panel">
          <ProductGallery key={product.id} productId={product.id} productName={product.name} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <h1 className="font-display text-3xl font-semibold text-primary sm:text-4xl wrap-break-word">
            {product.name}
          </h1>
          <ProductRating product={product} className="text-sm text-muted" />
          <p className="text-2xl font-semibold text-primary wrap-break-word">
            {formatCurrency(product.price)}
          </p>
          <ProductStock product={product} className="self-start" />
          <ProductCategory categoryId={product.categoryId} />
          <section aria-labelledby="product-description-title" className="mt-2">
            <h2 id="product-description-title" className="font-semibold text-foreground">
              Mô tả sản phẩm
            </h2>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted wrap-break-word sm:text-base">
              {product.description?.trim() || "Sản phẩm chưa có mô tả."}
            </p>
          </section>
        </div>
      </div>
      <ProductReviews key={product.id} productId={product.id} />
    </article>
  );
}
