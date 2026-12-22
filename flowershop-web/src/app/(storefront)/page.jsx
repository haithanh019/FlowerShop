import ShopPromises from "@/components/common/shop-promises";
import HomeBanner from "@/features/home/home-banner";
import HomeCategories from "@/features/home/home-categories";
import HomeSideBanners from "@/features/home/home-side-banners";
import HomeSuggestions from "@/features/home/home-suggestions";
import TopRated from "@/features/products/top-rated";
import RecentlyViewed from "@/features/products/recently-viewed";
import { canonicalUrl } from "@/lib/seo/site-url";

export const metadata = { alternates: canonicalUrl("/") };

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <div className="relative mx-auto grid max-w-content gap-5 px-4 pb-10 *:min-w-0 sm:gap-10 sm:px-6 sm:pt-6 sm:pb-14">
        <HomeBanner />
        <HomeCategories />
        <TopRated title="Khách khen nhiều" ratedOnly />
        <HomeSuggestions />
        <RecentlyViewed />
        <ShopPromises className="gap-5 border-t border-border pt-6 sm:grid-cols-3 sm:pt-8" />
        <HomeSideBanners />
      </div>
    </main>
  );
}
