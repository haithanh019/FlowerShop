import ShopPromises from "@/components/common/shop-promises";
import HomeBanner from "@/features/home/home-banner";
import HomeCategories from "@/features/home/home-categories";
import HomeShortcuts from "@/features/home/home-shortcuts";
import HomeSideBanners from "@/features/home/home-side-banners";
import HomeSuggestions from "@/features/home/home-suggestions";
import HomeTopRated from "@/features/home/home-top-rated";
import RecentlyViewed from "@/features/products/recently-viewed";
import { canonicalUrl } from "@/lib/seo/site-url";

export const metadata = { alternates: canonicalUrl("/") };

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <div className="relative mx-auto grid max-w-content gap-4 px-2 pt-2 pb-10 *:min-w-0 sm:gap-5 sm:px-6 sm:pt-6 sm:pb-14">
        <HomeBanner />
        <HomeShortcuts />
        <HomeCategories />
        <HomeTopRated />
        <RecentlyViewed />
        <HomeSuggestions />
        <ShopPromises className="gap-5 rounded-control bg-surface p-5 sm:grid-cols-3 sm:p-7" />
        <HomeSideBanners />
      </div>
    </main>
  );
}
