import Link from "next/link";
import HomeHero from "@/features/home/home-hero";
import HomeDiscovery from "@/features/home/home-discovery";
import HomeNewProducts from "@/features/home/home-new-products";
import { canonicalUrl } from "@/lib/seo/site-url";

export const metadata = { alternates: canonicalUrl("/") };

export default function HomePage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-4 py-6 sm:px-6 sm:py-10 lg:py-12"
    >
      <HomeHero />
      <HomeNewProducts />
      <HomeDiscovery />
      <section
        aria-labelledby="home-support-title"
        className="mt-10 rounded-panel border border-border bg-surface p-6 sm:mt-14 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 max-w-xl">
            <h2
              id="home-support-title"
              className="font-display text-2xl font-semibold text-primary"
            >
              Cần hỗ trợ khi chọn hoa?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Xem thông tin hỗ trợ và chính sách cửa hàng trước khi mua sắm.
            </p>
          </div>
          <Link
            href="/support"
            className="inline-flex min-h-11 items-center rounded-control border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-background"
          >
            Xem thông tin hỗ trợ
          </Link>
        </div>
      </section>
    </main>
  );
}
