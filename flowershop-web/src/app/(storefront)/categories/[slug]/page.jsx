import CategoryDetail from "@/features/categories/category-detail";

export const metadata = {
  title: "Chi tiết danh mục",
  description: "Thông tin danh mục hoa tại FlowerShop.",
};

export default async function CategoryDetailPage({ params }) {
  const { slug } = await params;

  return (
    <main id="main-content" tabIndex={-1}>
      <CategoryDetail slug={slug} />
    </main>
  );
}
