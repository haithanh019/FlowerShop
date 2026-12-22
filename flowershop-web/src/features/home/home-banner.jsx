import Image from "next/image";
import ButtonLink from "@/components/ui/button-link";
import { SITE } from "@/constants/site";

// One message and one button, low enough that the first products show on the first screen.
export default function HomeBanner() {
  return (
    <section
      aria-labelledby="home-title"
      className="relative flex h-56 items-center overflow-hidden bg-blush max-sm:-mx-4 sm:h-72 sm:rounded-panel lg:h-88"
    >
      <Image
        src="/images/home-hero.jpg"
        alt=""
        fill
        preload
        sizes="(min-width: 87.5rem) 84.5rem, 100vw"
        className="object-cover object-[80%_45%]"
      />
      <div className="absolute inset-0 bg-linear-to-r from-surface via-surface/75 via-45% to-transparent to-80%" />
      <div className="relative max-w-60 px-4 sm:max-w-md sm:px-10 lg:max-w-xl lg:px-14">
        <h1
          id="home-title"
          className="font-display text-3xl leading-tight font-semibold text-balance text-foreground sm:text-4xl lg:text-5xl lg:leading-tight"
        >
          Trao hoa, gửi yêu thương
        </h1>
        <p className="mt-2 text-sm text-foreground sm:text-base">
          Hoa tươi và bánh ngon của tiệm {SITE.name}.
        </p>
        <ButtonLink href="/products" className="mt-4">
          Chọn quà ngay
        </ButtonLink>
      </div>
    </section>
  );
}
