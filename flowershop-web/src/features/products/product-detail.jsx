"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import CartLink from "@/components/layouts/cart-link";
import Icon from "@/components/ui/icon";
import PageTitle from "@/components/ui/page-title";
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
import { DELIVERY_AREA, FREE_SHIPPING_FROM, MAX_SHIPPING_FEE } from "@/constants/shipping";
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

const LAYOUT_CLASSES =
  "grid gap-4 md:grid-cols-2 md:gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12";

function ProductDetailSkeleton() {
  return (
    <div className={LAYOUT_CLASSES}>
      <Skeleton className="aspect-square md:aspect-4/5" />
      <div className="grid content-start gap-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

// Phones have no header here: the way back and the cart lie on the picture.
function PictureControls() {
  const router = useRouter();
  const classes =
    "pointer-events-auto relative grid size-11 place-items-center rounded-full bg-surface text-foreground shadow-panel";
  return (
    <div className="pointer-events-none sticky top-3 z-20 -mb-11 flex justify-between md:hidden">
      <button
        type="button"
        aria-label="Quay lại"
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/products"))}
        className={classes}
      >
        <Icon name="chevron" className="size-5 rotate-180" />
      </button>
      <CartLink className={classes}>
        <span className="sr-only">Giỏ hàng</span>
      </CartLink>
    </div>
  );
}

function BuyingFacts({ product }) {
  return (
    <ul className="divide-y divide-border border-y border-border text-sm sm:text-base">
      <li className="flex min-h-12 items-center gap-3 py-2">
        <Icon name="truck" className="size-5 text-primary" />
        <span>
          Chỉ giao trong {DELIVERY_AREA}. Phí giao tối đa {formatCurrency(MAX_SHIPPING_FEE)}, miễn
          phí từ {formatCurrency(FREE_SHIPPING_FROM)}
        </span>
      </li>
      <li className="flex min-h-12 items-center gap-3 py-2">
        <Icon name="card" className="size-5 text-primary" />
        Tiền mặt khi nhận hàng hoặc chuyển khoản
      </li>
      <li className="empty:hidden">
        <AskShopButton text={`Tiệm ơi, mình muốn hỏi về "${product.name}": `}>
          Hỏi tiệm về sản phẩm này
        </AskShopButton>
      </li>
    </ul>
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
    <article data-product-page>
      <nav aria-label="Đường dẫn" className="mb-4 text-sm text-muted max-md:hidden">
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
      <PictureControls />
      <div className={LAYOUT_CLASSES}>
        <div className="min-w-0">
          <ProductGallery key={product.id} productId={product.id} productName={product.name} />
        </div>
        <div className="flex min-w-0 flex-col gap-3 md:gap-5">
          <div>
            <PageTitle>{product.name}</PageTitle>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 md:mt-3 md:flex-col md:items-start md:gap-y-3">
              <p className="text-2xl font-semibold text-foreground wrap-anywhere md:order-last md:text-3xl">
                {formatCurrency(product.price)}
              </p>
              <ProductRating product={product} className="text-sm text-muted sm:text-base" />
            </div>
          </div>
          <ProductStock product={product} className="self-start" />
          <AddToCart product={product} />
          <BuyingFacts product={product} />
          <section aria-labelledby="product-description-title">
            <h2 id="product-description-title" className="font-semibold text-foreground">
              Mô tả sản phẩm
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-foreground wrap-break-word sm:text-base">
              {product.description?.trim() || "Sản phẩm chưa có mô tả."}
            </p>
          </section>
          <ProductCategory categoryId={product.categoryId} />
        </div>
      </div>
      <ProductReviews key={product.id} productId={product.id} reviewCount={product.reviewCount} />
      <RelatedProducts product={product} />
      <RecentlyViewed currentId={product.id} className="mt-8 sm:mt-12" />
    </article>
  );
}
