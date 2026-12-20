import OrderList from "@/features/orders/order-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Đơn hàng của tôi", robots: { index: false, follow: false } };

export default async function OrdersPage({ searchParams }) {
  const accountId = await requireRouteRole("/orders");
  const { page } = await searchParams;
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <h1 className="mb-8 font-display text-3xl font-semibold text-primary sm:text-4xl">
        Đơn hàng của tôi
      </h1>
      <OrderList accountId={accountId} page={parsePage(page)} />
    </main>
  );
}
