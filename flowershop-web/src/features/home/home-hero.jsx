import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/constants/site";

export default function HomeHero() {
  return (
    <section
      aria-labelledby="home-title"
      className="grid items-center gap-6 rounded-panel border border-border bg-surface p-5 shadow-panel sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:p-12"
    >
      <div className="min-w-0 py-2 sm:py-4">
        <p className="text-sm font-semibold tracking-widest text-primary uppercase">
          {SITE.description}
        </p>
        <h1
          id="home-title"
          className="mt-4 font-display text-4xl font-semibold text-primary sm:text-6xl"
        >
          {SITE.name}
        </h1>
        <p className="mt-4 font-display text-3xl leading-tight text-foreground sm:text-4xl">
          Trao hoa, gửi yêu thương.
        </p>
        <p className="mt-4 max-w-md leading-relaxed text-muted">
          Tìm những sắc hoa dành cho người bạn trân quý, những dịp đặc biệt và cả những ngày bình
          thường.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href="/products"
            className="inline-flex min-h-12 items-center justify-center rounded-control bg-primary px-5 py-3 text-center text-sm font-semibold text-on-primary hover:bg-primary-hover"
          >
            Khám phá sản phẩm
          </Link>
          <Link
            href="/categories"
            className="inline-flex min-h-12 items-center justify-center rounded-control border border-primary px-5 py-3 text-center text-sm font-semibold text-primary hover:bg-background"
          >
            Xem danh mục
          </Link>
        </div>
      </div>
      <Image
        src="/images/home-bouquet.svg"
        width={720}
        height={600}
        alt=""
        unoptimized
        loading="eager"
        className="h-auto w-full min-w-0 rounded-panel"
      />
    </section>
  );
}
