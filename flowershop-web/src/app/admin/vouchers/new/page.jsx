import AdminPage from "@/components/layouts/admin-page";
import VoucherForm from "@/features/admin-vouchers/voucher-form";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Tạo mã giảm giá" };

export default async function NewVoucherPage() {
  const accountId = await requireRouteRole("/admin/vouchers/new");
  return (
    <AdminPage title="Tạo mã giảm giá">
      <VoucherForm accountId={accountId} />
    </AdminPage>
  );
}
