"use client";

import Link from "next/link";
import ShopPromises from "@/components/common/shop-promises";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import { ProductNotFound } from "@/features/catalog/catalog-not-found";
import AddToCart from "@/features/cart/add-to-cart";
import { useCategoryById } from "@/features/categories/use-categories";
import { ProductRating, ProductStock } from "@/features/products/product-facts";
import ProductGallery from "@/features/products/product-gallery";
import RelatedProducts from "@/features/products/related-products";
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

export default function ProductDetail({ slug, initialProduct }) {
  const query = useProductBySlug(slug, initialProduct);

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
  if (!product) return <ProductNotFound />;

  return (
    <article>
      <nav aria-label="Đường dẫn" className="px-2 text-sm text-muted sm:px-0">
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
      <div className="mt-3 grid gap-5 rounded-control bg-surface p-3 sm:p-5 md:grid-cols-2 md:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        <div className="min-w-0">
          <ProductGallery key={product.id} productId={product.id} productName={product.name} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 max-md:px-1">
          <h1 className="font-display text-2xl font-semibold text-foreground sm:text-4xl sm:leading-tight wrap-break-word">
            {product.name}
          </h1>
          <ProductRating product={product} className="text-sm text-muted" />
          <p className="rounded-control bg-blush/60 px-4 py-3 text-2xl font-semibold text-primary wrap-break-word sm:px-5 sm:py-4 sm:text-3xl">
            {formatCurrency(product.price)}
          </p>
          <ProductStock product={product} className="self-start" />
          <div
            data-buy-bar
            className="empty:hidden max-md:fixed max-md:inset-x-0 max-md:bottom-(--storefront-nav-clearance) max-md:z-20 max-md:border-t max-md:border-border max-md:bg-surface max-md:px-4 max-md:py-3"
          >
            <AddToCart product={product} />
          </div>
          <ProductCategory categoryId={product.categoryId} />
          <ShopPromises className="mt-auto gap-4 border-t border-border pt-5 lg:grid-cols-3" />
        </div>
      </div>
      <section
        aria-labelledby="product-description-title"
        className="mt-4 rounded-control bg-surface p-4 sm:mt-5 sm:p-6"
      >
        <h2
          id="product-description-title"
          className="font-display text-lg font-semibold text-primary sm:text-2xl"
        >
          Mô tả sản phẩm
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed whitespace-pre-line text-foreground wrap-break-word sm:text-base">
          {product.description?.trim() || "Sản phẩm chưa có mô tả."}
        </p>
      </section>
      <ProductReviews key={product.id} productId={product.id} />
      <RelatedProducts product={product} />
    </article>
  );
}
