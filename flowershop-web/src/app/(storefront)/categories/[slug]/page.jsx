import CategoryDetail from "@/features/categories/category-detail";
import { parseProductParams } from "@/features/products/product-params";

export const metadata = {
  title: "Chi tiết danh mục",
  description: "Thông tin danh mục hoa tại FlowerShop.",
};

export default async function CategoryDetailPage({ params, searchParams }) {
  const { slug } = await params;
  const { page } = parseProductParams(await searchParams);

  return (
    <main id="main-content" tabIndex={-1}>
      <CategoryDetail slug={slug} page={page} />
    </main>
  );
}
