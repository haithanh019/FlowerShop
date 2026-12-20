import Image from "next/image";
import ButtonLink from "@/components/ui/button-link";

export default function HomeHero() {
  return (
    <section aria-labelledby="home-title" className="relative overflow-hidden bg-blush">
      <div className="relative h-72 sm:h-96 lg:absolute lg:inset-0 lg:h-auto">
        <Image
          src="/images/home-hero.jpg"
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover object-right"
        />
      </div>
      <div className="relative mx-auto flex max-w-content flex-col justify-center px-4 py-10 sm:px-6 lg:min-h-[38rem] lg:py-20">
        <div className="max-w-xl">
          <p className="text-sm font-medium tracking-widest text-primary uppercase">
            Cửa hàng hoa trực tuyến
          </p>
          <h1
            id="home-title"
            className="mt-4 font-display text-4xl leading-tight font-semibold text-balance text-foreground sm:text-5xl lg:text-7xl lg:leading-[1.1]"
          >
            Trao hoa, gửi yêu thương
          </h1>
          <p className="mt-5 max-w-md leading-relaxed text-foreground/80 sm:text-lg">
            Những bó hoa dành cho người bạn trân quý, dịp đặc biệt và cả những ngày bình thường.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink href="/products" size="lg" className="max-sm:px-5! max-sm:text-sm!">
              Chọn hoa ngay
            </ButtonLink>
            <ButtonLink
              href="/categories"
              size="lg"
              className="max-sm:px-5! max-sm:text-sm!"
              variant="secondary"
            >
              Xem danh mục
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
