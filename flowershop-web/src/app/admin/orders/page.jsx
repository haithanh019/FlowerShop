import { requireRouteRole } from "@/lib/auth/server-route-guard";
import AdminPlaceholder from "@/components/layouts/admin-placeholder";

export const metadata = { title: "Quản lý đơn hàng" };

export default async function AdminOrdersPage() {
  await requireRouteRole("/admin/orders");
  return <AdminPlaceholder title="Quản lý đơn hàng" />;
}
