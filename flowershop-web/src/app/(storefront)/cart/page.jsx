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
      className="mx-auto w-full max-w-content px-4 pt-5 pb-10 sm:px-6 sm:pt-6"
    >
      <CartView accountId={accountId} />
      <RecentlyViewed className="mt-8 sm:mt-12" />
    </main>
  );
}
