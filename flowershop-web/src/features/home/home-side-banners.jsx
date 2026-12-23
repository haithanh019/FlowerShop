import Image from "next/image";
import Link from "next/link";
import { FREE_SHIPPING_FROM } from "@/constants/shipping";
import { buildProductsHref } from "@/features/products/product-params";
import { cn } from "@/utils/cn";
import { formatCurrency } from "@/utils/currency";

// sizes follows the height: the picture is as tall as the banner and cut at the sides.
const BANNERS = [
  {
    side: "right-full",
    image: "/images/auth.jpg",
    imageClasses: "object-[38%_50%]",
    sizes: "23rem",
    title: "Quà sinh nhật",
    text: "Gửi lời chúc tươi thắm đến người bạn thương.",
    href: buildProductsHref("/products", { search: "sinh nhật" }),
  },
  {
    side: "left-full",
    image: "/images/banner-roses.jpg",
    imageClasses: "object-[59%_50%]",
    sizes: "59rem",
    title: "Miễn phí giao",
    text: `Cho đơn hàng từ ${formatCurrency(FREE_SHIPPING_FROM)}.`,
    href: "/products",
  },
];

// Beside the page content, only where the screen has room for both. They follow the scrolling and
// leave the corner below free for the buttons there; a low window has no room for them.
export default function HomeSideBanners() {
  return BANNERS.map(({ side, image, imageClasses, sizes, title, text, href }) => (
    <div
      key={href}
      className={cn(
        "absolute top-6 bottom-14 w-50 max-[116rem]:hidden [@media(height<42rem)]:hidden",
        side,
      )}
    >
      <Link
        href={href}
        className="group sticky top-23.5 flex h-[min(30rem,calc(100dvh-29rem))] flex-col justify-end overflow-hidden rounded-control p-4 text-white focus-visible:-outline-offset-4 focus-visible:outline-white"
      >
        {/* fill needs a parent that is absolute, fixed or relative, and the link is sticky. */}
        <span className="absolute inset-0">
          <Image
            src={image}
            alt=""
            fill
            sizes={sizes}
            className={cn(
              "object-cover transition-transform duration-500 ease-brand motion-safe:group-hover:scale-105",
              imageClasses,
            )}
          />
        </span>
        <span className="absolute inset-0 bg-linear-to-t from-deep/95 via-deep/60 via-35% to-transparent to-75%" />
        <span className="relative font-display text-2xl leading-tight font-semibold">{title}</span>
        <span className="relative mt-2 text-sm">{text}</span>
        <span className="relative mt-4 self-start rounded-full bg-surface px-4 py-2 text-sm font-semibold text-primary">
          Xem ngay
        </span>
      </Link>
    </div>
  ));
}
