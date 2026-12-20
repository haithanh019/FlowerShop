import AdminPage from "@/components/layouts/admin-page";
import { ORDER_STATUS } from "@/constants/enums";
import AdminOrderList from "@/features/admin-orders/admin-order-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parseChoice, parseText } from "@/utils/list-href";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Quản lý đơn hàng" };

export default async function AdminOrdersPage({ searchParams }) {
  const accountId = await requireRouteRole("/admin/orders");
  const { status, code, page } = await searchParams;
  return (
    <AdminPage title="Quản lý đơn hàng">
      <AdminOrderList
        accountId={accountId}
        status={parseChoice(status, ORDER_STATUS)}
        code={parseText(code, 40)}
        page={parsePage(page)}
      />
    </AdminPage>
  );
}
