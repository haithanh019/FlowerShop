import Link from "next/link";
import { FOOTER_LINKS, SUPPORT_LINKS } from "@/constants/navigation";
import { SITE } from "@/constants/site";

const CONTACT_CLASSES =
  "inline-flex min-h-11 items-center font-semibold text-white hover:underline";

function FooterLinks({ title, links }) {
  return (
    <nav aria-label={title}>
      <h2 className="font-semibold text-white">{title}</h2>
      <ul className="flex flex-wrap gap-x-5">
        {links.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={href === "/cart" ? false : undefined}
              className="inline-flex min-h-11 items-center text-sm hover:text-white hover:underline"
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
    <footer className="bg-deep text-on-deep [--color-focus:var(--color-on-deep)]">
      <div className="mx-auto max-w-content px-4 py-6 sm:px-6">
        <div className="grid gap-5 md:grid-cols-[1fr_auto_auto] md:gap-12">
          <div>
            <Link
              href="/"
              aria-label={`${SITE.name} – Trang chủ (chân trang)`}
              className="inline-flex min-h-11 items-center font-display text-2xl font-semibold text-white"
            >
              {SITE.name}
            </Link>
            <p className="max-w-sm text-sm">
              Trao hoa, gửi yêu thương. Hoa tươi và bánh ngon của {SITE.name}.
            </p>
            <address className="mt-2 text-sm not-italic">
              <p>{SITE.address}</p>
              <p>(Địa chỉ cũ: {SITE.formerAddress})</p>
              <div className="flex flex-wrap gap-x-5">
                <a href={`tel:${SITE.phone}`} className={CONTACT_CLASSES}>
                  Gọi {SITE.phoneLabel}
                </a>
                <a href={SITE.mapUrl} target="_blank" rel="noreferrer" className={CONTACT_CLASSES}>
                  Xem đường đi trên Google Maps
                </a>
                <a
                  href={SITE.facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={CONTACT_CLASSES}
                >
                  Facebook
                </a>
              </div>
            </address>
          </div>
          <FooterLinks title="Khám phá cửa hàng" links={FOOTER_LINKS} />
          <FooterLinks title="Thông tin và hỗ trợ" links={SUPPORT_LINKS} />
        </div>
        <div className="mt-5 border-t border-white/15 pt-4 text-sm">
          <p>{SITE.name} · Tiệm bánh và hoa trực tuyến</p>
        </div>
      </div>
    </footer>
  );
}
