import { requireRouteRole } from "@/lib/auth/server-route-guard";
import AdminPlaceholder from "@/components/layouts/admin-placeholder";

export const metadata = { title: "Quản lý sản phẩm" };

export default async function AdminProductsPage() {
  await requireRouteRole("/admin/products");
  return <AdminPlaceholder title="Quản lý sản phẩm" />;
}
