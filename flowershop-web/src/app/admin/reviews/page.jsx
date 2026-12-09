import { requireRouteRole } from "@/lib/auth/server-route-guard";
import AdminPlaceholder from "@/components/layouts/admin-placeholder";

export const metadata = { title: "Quản lý đánh giá" };

export default async function AdminReviewsPage() {
  await requireRouteRole("/admin/reviews");
  return <AdminPlaceholder title="Quản lý đánh giá" />;
}
