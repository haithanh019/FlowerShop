import AdminPage from "@/components/layouts/admin-page";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/constants/enums";
import AdminOverview from "@/features/admin-dashboard/admin-overview";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parseChoice } from "@/utils/list-href";

export default async function AdminDashboardPage({ searchParams }) {
  const accountId = await requireRouteRole("/admin");
  const { status, payment } = await searchParams;
  return (
    <AdminPage title="Tổng quan quản trị">
      <AdminOverview
        accountId={accountId}
        status={parseChoice(status, ORDER_STATUS)}
        payment={parseChoice(payment, PAYMENT_STATUS)}
      />
    </AdminPage>
  );
}
