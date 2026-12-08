import { requireRouteRole } from "@/lib/auth/server-route-guard";
import AdminPlaceholder from "@/components/layouts/admin-placeholder";
import { ADMIN_LINKS } from "@/constants/admin-navigation";

export default async function AdminDashboardPage() {
  await requireRouteRole("/admin");
  return (
    <AdminPlaceholder title="Tổng quan quản trị">
      <p className="mt-2 text-sm text-muted">Đây là bố cục mẫu, chưa kết nối dữ liệu quản trị.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ADMIN_LINKS.slice(1).map(({ href, label }) => (
          <div key={href} className="rounded-control border border-border bg-background p-4">
            <h2 className="font-semibold text-foreground">{label}</h2>
            <p className="mt-2 text-sm text-muted">Chưa triển khai</p>
          </div>
        ))}
      </div>
    </AdminPlaceholder>
  );
}
