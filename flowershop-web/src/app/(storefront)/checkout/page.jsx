import RoutePlaceholder from "@/components/layouts/route-placeholder";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Thanh toán", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  await requireRouteRole("/checkout");
  return <RoutePlaceholder title="Thanh toán" />;
}
