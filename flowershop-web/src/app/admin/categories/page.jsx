import { requireRouteRole } from "@/lib/auth/server-route-guard";
import AdminPlaceholder from "@/components/layouts/admin-placeholder";

export const metadata = { title: "Quản lý danh mục" };

export default async function AdminCategoriesPage() {
  await requireRouteRole("/admin/categories");
  return <AdminPlaceholder title="Quản lý danh mục" />;
}
