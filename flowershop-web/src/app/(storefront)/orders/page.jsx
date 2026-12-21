import AccountShell from "@/components/layouts/account-shell";
import PageTitle from "@/components/ui/page-title";
import OrderList from "@/features/orders/order-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Đơn hàng của tôi", robots: { index: false, follow: false } };

export default async function OrdersPage({ searchParams }) {
  const accountId = await requireRouteRole("/orders");
  const { page } = await searchParams;
  return (
    <AccountShell current="/orders">
      <PageTitle className="mb-3 px-2 sm:mb-4 sm:px-0">Đơn hàng của tôi</PageTitle>
      <OrderList accountId={accountId} page={parsePage(page)} />
    </AccountShell>
  );
}
