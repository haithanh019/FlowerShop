import { requireRouteRole } from "@/lib/auth/server-route-guard";
import AdminPlaceholder from "@/components/layouts/admin-placeholder";

export const metadata = { title: "Quản lý voucher" };

export default async function AdminVouchersPage() {
  await requireRouteRole("/admin/vouchers");
  return <AdminPlaceholder title="Quản lý voucher" />;
}
