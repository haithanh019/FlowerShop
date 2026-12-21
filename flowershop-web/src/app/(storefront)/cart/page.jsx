import CartView from "@/features/cart/cart-view";
import RecentlyViewed from "@/features/products/recently-viewed";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Giỏ hàng", robots: { index: false, follow: false } };

export default async function CartPage() {
  const accountId = await requireRouteRole("/cart");
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-2 py-4 sm:px-6 sm:py-6"
    >
      <CartView accountId={accountId} />
      <RecentlyViewed className="mt-4 sm:mt-5" />
    </main>
  );
}
