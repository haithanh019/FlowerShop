import Link from "next/link";
import ShopPromises from "@/components/common/shop-promises";
import HomeCategories from "@/features/home/home-categories";
import HomeHero from "@/features/home/home-hero";
import HomeNewProducts from "@/features/home/home-new-products";
import { canonicalUrl } from "@/lib/seo/site-url";

export const metadata = { alternates: canonicalUrl("/") };

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <HomeHero />
      <div className="mx-auto grid max-w-content gap-14 px-4 py-12 *:min-w-0 sm:gap-20 sm:px-6 sm:py-20">
        <HomeCategories />
        <HomeNewProducts />
        <ShopPromises className="gap-6 border-y border-border py-8 sm:grid-cols-3 sm:gap-8 sm:py-10" />
      </div>
      <section aria-labelledby="home-support-title" className="bg-blush">
        <div className="mx-auto flex max-w-content flex-col items-center px-4 py-14 text-center sm:px-6 sm:py-20">
          <h2
            id="home-support-title"
            className="font-display text-3xl font-semibold text-foreground sm:text-4xl"
          >
            Cần hỗ trợ khi chọn hoa?
          </h2>
          <p className="mt-3 max-w-lg leading-relaxed text-muted">
            Xem cách đặt hoa, thanh toán và theo dõi đơn hàng trước khi mua sắm.
          </p>
          <Link
            href="/support"
            className="mt-7 inline-flex min-h-12 items-center rounded-full border border-primary px-7 text-sm font-semibold text-primary hover:bg-surface"
          >
            Xem thông tin hỗ trợ
          </Link>
        </div>
      </section>
    </main>
  );
}
