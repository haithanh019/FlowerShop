import { requireRouteRole } from "@/lib/auth/server-route-guard";
import RoutePlaceholder from "@/components/layouts/route-placeholder";

export const metadata = { title: "Giỏ hàng", robots: { index: false, follow: false } };

export default async function CartPage() {
  await requireRouteRole("/cart");
  return <RoutePlaceholder title="Giỏ hàng" />;
}
