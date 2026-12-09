import { requireRouteRole } from "@/lib/auth/server-route-guard";
import RoutePlaceholder from "@/components/layouts/route-placeholder";

export const metadata = { title: "Tài khoản", robots: { index: false, follow: false } };

export default async function AccountPage() {
  await requireRouteRole("/account");
  return <RoutePlaceholder title="Tài khoản" />;
}
