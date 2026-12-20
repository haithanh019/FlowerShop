import Link from "next/link";
import AdminPage from "@/components/layouts/admin-page";
import AdminOverview from "@/features/admin-dashboard/admin-overview";
import { ADMIN_LINKS } from "@/constants/admin-navigation";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export default async function AdminDashboardPage() {
  const accountId = await requireRouteRole("/admin");
  return (
    <AdminPage title="Tổng quan quản trị">
      <AdminOverview accountId={accountId} />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ADMIN_LINKS.slice(1).map(({ href, label, description }) => (
          <li
            key={href}
            className="relative rounded-panel border border-border bg-surface p-5 hover:border-primary"
          >
            <h2 className="font-semibold text-foreground">
              <Link href={href} prefetch={false} className="after:absolute after:inset-0">
                {label}
              </Link>
            </h2>
            <p className="mt-2 text-sm text-muted">{description}</p>
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
