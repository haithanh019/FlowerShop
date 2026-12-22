import Link from "next/link";
import PageTitle from "@/components/ui/page-title";
import ProductFilters from "@/features/products/product-filters";
import ProductGrid from "@/features/products/product-grid";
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
      className="mx-auto w-full max-w-content px-4 pt-5 pb-10 sm:px-6 sm:pt-6"
    >
      <ProductFilters criteria={criteria}>
        <PageTitle>{keyword ? "Kết quả tìm kiếm" : "Sản phẩm"}</PageTitle>
        {keyword && (
          <p className="mt-1 text-sm text-muted wrap-anywhere sm:text-base">
            Từ khóa: {keyword}
            <Link
              href="/products"
              className="ml-3 inline-block rounded-sm py-1.5 font-semibold whitespace-nowrap text-primary underline underline-offset-4"
            >
              Xem tất cả sản phẩm
            </Link>
          </p>
        )}
      </ProductFilters>
      <ProductGrid
        basePath="/products"
        criteria={criteria}
        className="sm:grid-cols-3 lg:grid-cols-4"
      />
    </main>
  );
}
