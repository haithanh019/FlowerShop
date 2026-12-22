"use client";

import Link from "next/link";
import BuyBar from "@/components/common/buy-bar";
import ShopPromises from "@/components/common/shop-promises";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import { ProductNotFound } from "@/features/catalog/catalog-not-found";
import AddToCart from "@/features/cart/add-to-cart";
import AskShopButton from "@/features/chat/ask-shop-button";
import { useCategoryById } from "@/features/categories/use-categories";
import { ProductRating, ProductStock } from "@/features/products/product-facts";
import ProductGallery from "@/features/products/product-gallery";
import RecentlyViewed from "@/features/products/recently-viewed";
import RelatedProducts from "@/features/products/related-products";
import { useProductBySlug } from "@/features/products/use-products";
import ProductReviews from "@/features/reviews/product-reviews";
import Skeleton from "@/components/ui/skeleton";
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

function ProductDetailSkeleton() {
  return (
    <div className="grid gap-5 rounded-control bg-surface p-3 sm:p-5 md:grid-cols-2 md:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
      <Skeleton className="aspect-4/5 w-full" />
      <div className="grid content-start gap-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

export default function ProductDetail({ slug, initialProduct }) {
  const query = useProductBySlug(slug, initialProduct);

  if (query.isPending) {
    return (
      <LoadingState label="Đang tải thông tin sản phẩm...">
        <ProductDetailSkeleton />
      </LoadingState>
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
          <p className="rounded-control bg-blush/60 px-4 py-3 text-2xl font-semibold text-foreground wrap-break-word sm:px-5 sm:py-4 sm:text-3xl">
            {formatCurrency(product.price)}
          </p>
          <ProductStock product={product} className="self-start" />
          <BuyBar>
            <AddToCart product={product} />
          </BuyBar>
          <AskShopButton
            text={`Shop ơi, mình muốn hỏi về "${product.name}": `}
            className="self-start"
          >
            Hỏi shop về sản phẩm này
          </AskShopButton>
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
      <RecentlyViewed currentId={product.id} className="mt-4 sm:mt-5" />
    </article>
  );
}
