import { notFound } from "next/navigation";
import AdminOrderDetail from "@/features/admin-orders/admin-order-detail";
import { detailPath } from "@/lib/auth/route-access";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Chi tiết đơn hàng" };

export default async function AdminOrderPage({ params }) {
  const { orderId } = await params;
  const path = detailPath("/admin/orders", orderId);
  if (!path) notFound();
  const accountId = await requireRouteRole(path);
  return <AdminOrderDetail accountId={accountId} orderId={orderId} />;
}
