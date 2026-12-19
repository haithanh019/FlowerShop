import { notFound } from "next/navigation";
import ProductDetail from "@/features/products/product-detail";
import { ODATA_LIMITS } from "@/lib/odata/odata-schema";

export const metadata = {
  title: "Chi tiết sản phẩm",
  description: "Thông tin sản phẩm hoa tại FlowerShop.",
};

export default async function ProductDetailPage({ params }) {
  const { slug } = await params;
  // A longer value cannot be a stored slug and would be rejected by the query builder.
  if (slug.length > ODATA_LIMITS.maxStringLength) notFound();

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-4 py-8 sm:px-6 sm:py-12"
    >
      <ProductDetail slug={slug} />
    </main>
  );
}
