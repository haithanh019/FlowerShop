import { notFound } from "next/navigation";
import AdminPage from "@/components/layouts/admin-page";
import VoucherEditor from "@/features/admin-vouchers/voucher-editor";
import { detailPath } from "@/lib/auth/route-access";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Sửa mã giảm giá" };

export default async function EditVoucherPage({ params }) {
  const { voucherId } = await params;
  const path = detailPath("/admin/vouchers", voucherId);
  if (!path) notFound();
  const accountId = await requireRouteRole(path);
  return (
    <AdminPage title="Sửa mã giảm giá">
      <VoucherEditor accountId={accountId} voucherId={voucherId} />
    </AdminPage>
  );
}
