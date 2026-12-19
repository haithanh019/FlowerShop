import CategoryList from "@/features/categories/category-list";

export const metadata = {
  title: "Danh mục hoa",
  description: "Khám phá các danh mục hoa tại FlowerShop.",
};

export default function CategoriesPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <CategoryList />
    </main>
  );
}
