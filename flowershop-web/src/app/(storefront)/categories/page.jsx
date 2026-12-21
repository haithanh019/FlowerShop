import CategoryList from "@/features/categories/category-list";
import { canonicalUrl } from "@/lib/seo/site-url";
import { SITE } from "@/constants/site";

export const metadata = {
  title: "Danh mục hoa",
  description: `Khám phá các danh mục hoa tại ${SITE.name}.`,
  alternates: canonicalUrl("/categories"),
};

export default function CategoriesPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <CategoryList />
    </main>
  );
}
