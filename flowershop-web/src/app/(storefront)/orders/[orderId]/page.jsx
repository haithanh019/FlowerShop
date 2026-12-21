import Link from "next/link";
import { notFound } from "next/navigation";
import AccountShell from "@/components/layouts/account-shell";
import Icon from "@/components/ui/icon";
import OrderDetail from "@/features/orders/order-detail";
import { detailPath } from "@/lib/auth/route-access";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Chi tiết đơn hàng", robots: { index: false, follow: false } };

export default async function OrderDetailPage({ params }) {
  const { orderId } = await params;
  const path = detailPath("/orders", orderId);
  if (!path) notFound();
  const accountId = await requireRouteRole(path);
  return (
    <AccountShell current="/orders">
      <Link
        href="/orders"
        prefetch={false}
        className="mb-1 inline-flex max-sm:px-2 min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <Icon name="chevron" className="size-4 rotate-180" />
        Đơn hàng của tôi
      </Link>
      <OrderDetail accountId={accountId} orderId={orderId} />
    </AccountShell>
  );
}
