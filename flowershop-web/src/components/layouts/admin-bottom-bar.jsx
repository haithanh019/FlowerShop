"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import CountBadge from "@/components/common/count-badge";
import { BOTTOM_BAR_CLASSES, tabClasses } from "@/components/layouts/bottom-tab";
import Icon from "@/components/ui/icon";
import { ADMIN_LINKS } from "@/constants/admin-navigation";
import LogoutButton from "@/features/auth/logout-button";
import ChatCount from "@/features/chat/chat-count";
import { useDismissibleDetails } from "@/hooks/use-dismissible-details";
import { isActiveAdminPath } from "@/utils/admin-navigation";
import { cn } from "@/utils/cn";

// The daily work stands in the bar, the rest opens above "Thêm".
const DAILY = ["/admin", "/admin/orders", "/admin/products", "/admin/messages"];
const DAILY_LINKS = DAILY.map((path) => ADMIN_LINKS.find(({ href }) => href === path));
const MORE_LINKS = ADMIN_LINKS.filter(({ href }) => !DAILY.includes(href));

export default function AdminBottomBar() {
  const pathname = usePathname();
  const menuRef = useDismissibleDetails();
  const current = (href) => (pathname === href ? "page" : undefined);

  function closeMenu() {
    menuRef.current.open = false;
  }

  return (
    <nav aria-label="Điều hướng quản trị di động" className={BOTTOM_BAR_CLASSES}>
      <ul className="grid h-(--mobile-nav-height) grid-cols-5 *:min-w-0">
        {DAILY_LINKS.map(({ href, label, icon }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              aria-current={current(href)}
              className={tabClasses(isActiveAdminPath(pathname, href))}
            >
              <Icon name={icon} />
              {label}
              {href === "/admin/messages" && (
                <ChatCount>{(count) => <CountBadge count={count} unit="tin mới" />}</ChatCount>
              )}
            </Link>
          </li>
        ))}
        <li>
          <details ref={menuRef} className="size-full">
            <summary
              className={cn(
                tabClasses(MORE_LINKS.some(({ href }) => isActiveAdminPath(pathname, href))),
                "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
              )}
            >
              <Icon name="more" />
              Thêm
            </summary>
            <div className="absolute right-2 bottom-full mb-2 w-60 rounded-panel border border-border bg-surface p-2 shadow-panel">
              <ul>
                {MORE_LINKS.map(({ href, label, icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      prefetch={false}
                      aria-current={current(href)}
                      onClick={closeMenu}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-control px-4 text-sm hover:bg-blush",
                        isActiveAdminPath(pathname, href)
                          ? "font-semibold text-primary"
                          : "font-medium text-foreground",
                      )}
                    >
                      <Icon name={icon} />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
              <LogoutButton className="mt-1 w-full border-t border-border" />
            </div>
          </details>
        </li>
      </ul>
    </nav>
  );
}
