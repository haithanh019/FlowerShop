import Link from "next/link";
import ProductFilters from "@/features/products/product-filters";
import ProductGrid from "@/features/products/product-grid";
import { buildProductsHref, parseProductParams } from "@/features/products/product-params";
import { canonicalUrl } from "@/lib/seo/site-url";

// Search, filter and sort variations repeat the same products, so only the plain pages are indexed.
export async function generateMetadata({ searchParams }) {
  const { page, ...criteria } = parseProductParams(await searchParams);
  return {
    title: criteria.search ? `Kết quả tìm kiếm: ${criteria.search}` : "Sản phẩm",
    description: "Khám phá các sản phẩm hoa tại FlowerShop.",
    ...(Object.keys(criteria).length > 0
      ? { robots: { index: false, follow: true } }
      : { alternates: canonicalUrl(buildProductsHref("/products", { page })) }),
  };
}

export default async function ProductsPage({ searchParams }) {
  const criteria = parseProductParams(await searchParams);
  const keyword = criteria.search;

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-4 py-8 sm:px-6 sm:py-12"
    >
      <header className="mb-8 max-w-2xl">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          FlowerShop · Cửa hàng
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-primary sm:text-4xl">
          {keyword ? "Kết quả tìm kiếm" : "Sản phẩm"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted wrap-break-word sm:text-base">
          {keyword ? `Từ khóa: ${keyword}` : "Khám phá các sản phẩm hoa của cửa hàng."}
        </p>
        {keyword && (
          <Link
            href="/products"
            className="mt-2 inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-primary underline underline-offset-4"
          >
            Xem tất cả sản phẩm
          </Link>
        )}
      </header>
      <ProductFilters criteria={criteria} />
      <ProductGrid basePath="/products" criteria={criteria} />
    </main>
  );
}
