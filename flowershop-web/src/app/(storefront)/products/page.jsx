import RoutePlaceholder from "@/components/layouts/route-placeholder";
import ProductGrid from "@/features/products/product-grid";
import { normalizeSearchTerm } from "@/utils/navigation";

export const metadata = {
  title: "Sản phẩm",
  description: "Khám phá các sản phẩm hoa tại FlowerShop.",
};

export default async function ProductsPage({ searchParams }) {
  const { q } = await searchParams;
  const keyword = normalizeSearchTerm(q);

  // Search results arrive in 6.5.5; never show the unfiltered list as if it matched a keyword.
  if (keyword) {
    return (
      <RoutePlaceholder title="Sản phẩm">
        <p className="mt-3 wrap-break-word">Từ khóa: {keyword}</p>
      </RoutePlaceholder>
    );
  }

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
          Sản phẩm
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          Khám phá các sản phẩm hoa mới nhất của cửa hàng.
        </p>
      </header>
      <ProductGrid />
    </main>
  );
}
