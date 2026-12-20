import Link from "next/link";
import { notFound } from "next/navigation";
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
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <Link
        href="/orders"
        prefetch={false}
        className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <Icon name="chevron" className="size-4 rotate-180" />
        Đơn hàng của tôi
      </Link>
      <OrderDetail accountId={accountId} orderId={orderId} />
    </main>
  );
}
