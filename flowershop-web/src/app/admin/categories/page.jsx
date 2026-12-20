import AdminPage from "@/components/layouts/admin-page";
import AdminCategoryList from "@/features/admin-categories/admin-category-list";
import { CATEGORY_MAX_PAGE } from "@/features/categories/category-service";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Quản lý danh mục" };

export default async function AdminCategoriesPage({ searchParams }) {
  const accountId = await requireRouteRole("/admin/categories");
  const { page } = await searchParams;
  return (
    <AdminPage title="Quản lý danh mục">
      <AdminCategoryList
        accountId={accountId}
        page={Math.min(parsePage(page), CATEGORY_MAX_PAGE)}
      />
    </AdminPage>
  );
}
