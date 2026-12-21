"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ButtonLink from "@/components/ui/button-link";
import Icon from "@/components/ui/icon";
import { useSlides } from "@/hooks/use-slides";
import { cn } from "@/utils/cn";

const SLIDE_MS = 6000;

const SLIDES = [
  {
    image: "/images/home-hero.jpg",
    title: "Trao hoa, gửi yêu thương",
    text: "Hoa tươi và bánh ngon dành cho người bạn trân quý, dịp đặc biệt và cả những ngày bình thường.",
    links: [
      ["Mua ngay", "/products"],
      ["Xem danh mục", "/categories"],
    ],
  },
  {
    image: "/images/banner-sunflower.jpg",
    title: "Rực rỡ như nắng mai",
    text: "Một bó hoa tươi sáng cho ngày thêm vui.",
    links: [["Xem sản phẩm mới nhất", "/products"]],
  },
  {
    image: "/images/banner-roses.jpg",
    title: "Được khách hàng yêu thích",
    text: "Đánh giá từ những người đã mua và nhận hàng.",
    links: [["Xem sản phẩm được đánh giá cao", "/products?sort=rating-desc"]],
  },
];

const SIDE_BANNERS = [
  { image: "/images/banner-red.jpg", title: "Giá tốt mỗi ngày", href: "/products?sort=price-asc" },
  {
    image: "/images/banner-basket.jpg",
    title: "Quà tặng cao cấp",
    href: "/products?sort=price-desc",
  },
];

const CONTROL_CLASSES =
  "grid size-10 place-items-center rounded-full bg-surface/85 text-primary shadow-panel hover:bg-surface";

function Slides() {
  const [track, index, show, handleScroll] = useSlides(SLIDES.length);
  const [paused, setPaused] = useState(false);
  // While the pointer or the focus is inside, the slide being read must not move away.
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (paused || held || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }
    const timer = setTimeout(() => show(index + 1), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index, paused, held, show]);

  return (
    <section
      aria-labelledby="home-title"
      className="group relative overflow-hidden rounded-control bg-blush"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <ul
        ref={track}
        onScroll={handleScroll}
        className="flex h-80 snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto scroll-smooth motion-reduce:scroll-auto lg:h-[25rem]"
      >
        {SLIDES.map(({ image, title, text, links }, position) => {
          const Heading = position ? "h2" : "h1";
          return (
            <li key={image} className="relative w-full shrink-0 snap-start">
              <Image
                src={image}
                alt=""
                fill
                preload={position === 0}
                sizes="(min-width: 87.5rem) 56rem, (min-width: 64rem) 66vw, 100vw"
                className="object-cover object-right"
              />
              <div className="absolute inset-0 bg-linear-to-r from-blush via-blush/80 to-transparent" />
              <div className="relative flex h-full max-w-[85%] flex-col justify-center px-5 pb-8 sm:max-w-[60%] sm:px-12">
                <Heading
                  id={position ? undefined : "home-title"}
                  className="font-display text-3xl leading-tight font-semibold text-balance text-foreground sm:text-5xl"
                >
                  {title}
                </Heading>
                <p className="mt-3 text-sm leading-relaxed text-foreground sm:text-base">{text}</p>
                <div className="mt-5 flex flex-wrap gap-2 sm:gap-3">
                  {links.map(([label, href], order) => (
                    <ButtonLink
                      key={href}
                      href={href}
                      variant={order ? "secondary" : "primary"}
                      className="max-sm:px-3.5!"
                    >
                      {label}
                    </ButtonLink>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        aria-label="Banner trước"
        onClick={() => show(index - 1)}
        className={cn(CONTROL_CLASSES, "absolute top-1/2 left-1 -translate-y-1/2 max-sm:hidden")}
      >
        <Icon name="chevron" className="size-5 rotate-180" />
      </button>
      <button
        type="button"
        aria-label="Banner tiếp theo"
        onClick={() => show(index + 1)}
        className={cn(CONTROL_CLASSES, "absolute top-1/2 right-1 -translate-y-1/2 max-sm:hidden")}
      >
        <Icon name="chevron" />
      </button>
      <div className="absolute inset-x-0 bottom-2 flex items-center justify-center">
        {SLIDES.map(({ image, title }, position) => (
          <button
            key={image}
            type="button"
            aria-label={`Banner ${position + 1}: ${title}`}
            aria-current={position === index ? "true" : undefined}
            onClick={() => show(position)}
            className="grid size-7 place-items-center"
          >
            <span
              className={cn(
                "h-2 rounded-full border border-primary transition-all",
                position === index ? "w-5 bg-primary" : "w-2 bg-surface",
              )}
            />
          </button>
        ))}
        <button
          type="button"
          aria-label={paused ? "Tiếp tục chuyển banner" : "Tạm dừng chuyển banner"}
          onClick={() => setPaused((value) => !value)}
          className="grid size-7 place-items-center rounded-full bg-surface/85 text-primary"
        >
          <Icon name={paused ? "play" : "pause"} className="size-4" />
        </button>
      </div>
    </section>
  );
}

export default function HomeBanner() {
  return (
    <div className="grid gap-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Slides />
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        {SIDE_BANNERS.map(({ image, title, href }) => (
          <li
            key={href}
            className="group relative h-28 overflow-hidden rounded-control sm:h-40 lg:h-auto"
          >
            <Image
              src={image}
              alt=""
              fill
              sizes="(min-width: 87.5rem) 28rem, (min-width: 64rem) 33vw, 50vw"
              className="object-cover transition-transform duration-500 ease-brand motion-safe:group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-linear-to-t from-deep/85 to-transparent" />
            <Link
              href={href}
              className="absolute inset-0 flex items-end p-3 font-display text-lg font-semibold text-white focus-visible:-outline-offset-4 focus-visible:outline-white sm:p-5 sm:text-2xl"
            >
              {title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
