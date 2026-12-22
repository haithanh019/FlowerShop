import Link from "next/link";
import PageTitle from "@/components/ui/page-title";
import ProductFilters from "@/features/products/product-filters";
import ProductGrid from "@/features/products/product-grid";
import ProductSort from "@/features/products/product-sort";
import { buildProductsHref, parseProductParams } from "@/features/products/product-params";
import { canonicalUrl } from "@/lib/seo/site-url";
import { SITE } from "@/constants/site";

// Search, filter and sort variations repeat the same products, so only the plain pages are indexed.
export async function generateMetadata({ searchParams }) {
  const { page, ...criteria } = parseProductParams(await searchParams);
  return {
    title: criteria.search ? `Kết quả tìm kiếm: ${criteria.search}` : "Sản phẩm",
    description: `Khám phá hoa và bánh tại ${SITE.name}.`,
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
      className="mx-auto w-full max-w-content px-2 py-4 sm:px-6 sm:py-6"
    >
      <header className="mb-3 rounded-control bg-surface px-4 py-4 sm:mb-4 sm:px-6">
        <PageTitle>{keyword ? "Kết quả tìm kiếm" : "Sản phẩm"}</PageTitle>
        <p className="mt-1 text-sm leading-relaxed text-muted wrap-break-word sm:text-base">
          {keyword ? `Từ khóa: ${keyword}` : "Khám phá hoa và bánh của cửa hàng."}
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
      <div className="grid grid-cols-1 items-start gap-3 sm:gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <ProductFilters criteria={criteria} />
        <div className="grid min-w-0 grid-cols-1 gap-3">
          <ProductSort criteria={criteria} />
          <div>
            <ProductGrid
              basePath="/products"
              criteria={criteria}
              className="sm:grid-cols-3 xl:grid-cols-4"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
