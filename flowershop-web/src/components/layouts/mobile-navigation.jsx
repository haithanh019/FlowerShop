"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/ui/icon";
import { MOBILE_NAV_LINKS } from "@/constants/navigation";
import { cn } from "@/utils/cn";
import { isActivePath } from "@/utils/navigation";

const ICONS = { "/": "home", "/products": "flower", "/categories": "grid", "/cart": "cart" };

export default function MobileNavigation() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Điều hướng di động"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom,0px)] md:hidden"
    >
      <ul className="grid h-(--mobile-nav-height) grid-cols-4">
        {MOBILE_NAV_LINKS.map(({ href, label }) => (
          <li key={href} className="min-w-0 p-1">
            <Link
              href={href}
              prefetch={href === "/cart" ? false : undefined}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "flex h-full min-w-0 flex-col items-center justify-center gap-1 rounded-control px-1 text-center text-xs leading-tight wrap-break-word focus-visible:-outline-offset-2",
                isActivePath(pathname, href)
                  ? "bg-blush font-semibold text-primary"
                  : "font-medium text-muted hover:bg-background hover:text-primary",
              )}
            >
              <Icon name={ICONS[href]} />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
