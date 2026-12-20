import CartView from "@/features/cart/cart-view";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Giỏ hàng", robots: { index: false, follow: false } };

export default async function CartPage() {
  const accountId = await requireRouteRole("/cart");
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-4 py-8 sm:px-6 sm:py-12"
    >
      <CartView accountId={accountId} />
    </main>
  );
}
