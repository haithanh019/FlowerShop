"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MOBILE_NAV_LINKS } from "@/constants/navigation";
import { cn } from "@/utils/cn";
import { isActivePath } from "@/utils/navigation";

const icons = {
  "/": (
    <>
      <path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7" />
    </>
  ),
  "/products": (
    <>
      <path d="M12 8C5 1 1 11 8 12c-7 5 2 11 4 4 2 7 11 1 4-4 7-1 3-11-4-4Z" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  "/categories": (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  "/cart": (
    <>
      <path d="M3 4h2l2.5 12h11l3-9H6" />
      <circle cx="9" cy="20" r="1" />
      <circle cx="18" cy="20" r="1" />
    </>
  ),
};

function NavigationIcon({ href }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5 shrink-0"
    >
      {icons[href]}
    </svg>
  );
}

export default function MobileNavigation() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom,0px)] md:hidden"
    >
      <ul className="grid h-[var(--mobile-nav-height)] grid-cols-4">
        {MOBILE_NAV_LINKS.map(({ href, label }) => (
          <li key={href} className="min-w-0 p-1">
            <Link
              href={href}
              prefetch={href === "/cart" ? false : undefined}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "flex h-full min-w-0 flex-col items-center justify-center gap-1 rounded-control px-1 text-center text-xs leading-tight break-words focus-visible:outline-offset-[-2px]",
                isActivePath(pathname, href)
                  ? "bg-background font-semibold text-primary"
                  : "font-medium text-muted hover:bg-background hover:text-primary",
              )}
            >
              <NavigationIcon href={href} />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
