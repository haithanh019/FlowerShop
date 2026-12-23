import AccountShell from "@/components/layouts/account-shell";
import PageTitle from "@/components/ui/page-title";
import { ORDER_STATUS } from "@/constants/enums";
import OrderList from "@/features/orders/order-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parseChoice } from "@/utils/list-href";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Đơn hàng của tôi", robots: { index: false, follow: false } };

export default async function OrdersPage({ searchParams }) {
  const accountId = await requireRouteRole("/orders");
  const { page, status } = await searchParams;
  return (
    <AccountShell current="/orders">
      <PageTitle className="mb-4">Đơn hàng của tôi</PageTitle>
      <OrderList
        accountId={accountId}
        page={parsePage(page)}
        status={parseChoice(status, ORDER_STATUS)}
      />
    </AccountShell>
  );
}
