import CheckoutView from "@/features/checkout/checkout-view";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Thanh toán", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const accountId = await requireRouteRole("/checkout");
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-4 py-8 sm:px-6 sm:py-12"
    >
      <CheckoutView accountId={accountId} />
    </main>
  );
}
