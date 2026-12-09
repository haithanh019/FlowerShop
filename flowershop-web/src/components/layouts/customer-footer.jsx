import Link from "next/link";
import { MOBILE_NAV_LINKS, SUPPORT_LINKS } from "@/constants/navigation";
import { SITE } from "@/constants/site";

function FooterLinks({ title, links }) {
  return (
    <nav aria-label={title}>
      <h2 className="font-semibold text-foreground">{title}</h2>
      <ul className="mt-2">
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={href === "/cart" ? false : undefined}
              className="inline-flex min-h-11 items-center text-sm text-muted hover:text-primary hover:underline"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function CustomerFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-content px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          <div>
            <Link
              href="/"
              aria-label={`${SITE.name} – Trang chủ (chân trang)`}
              className="inline-flex min-h-11 items-center font-display text-2xl font-semibold text-primary"
            >
              {SITE.name}
            </Link>
            <p className="mt-2 max-w-sm text-sm text-muted">
              Trao hoa, gửi yêu thương. Khám phá các bộ sưu tập hoa của FlowerShop.
            </p>
          </div>
          <FooterLinks title="Khám phá cửa hàng" links={MOBILE_NAV_LINKS} />
          <FooterLinks title="Thông tin và hỗ trợ" links={SUPPORT_LINKS} />
        </div>
        <div className="mt-6 border-t border-border pt-5 text-sm text-muted">
          <p>{SITE.name} · Cửa hàng hoa trực tuyến</p>
        </div>
      </div>
    </footer>
  );
}
