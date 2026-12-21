"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Badge from "@/components/ui/badge";
import Icon from "@/components/ui/icon";
import { ADMIN_LINKS } from "@/constants/admin-navigation";
import ChatCount from "@/features/chat/chat-count";
import { useDismissibleDetails } from "@/hooks/use-dismissible-details";
import { isActiveAdminPath } from "@/utils/admin-navigation";
import { cn } from "@/utils/cn";

function AdminNavigation({ label, pathname, onNavigate }) {
  return (
    <nav aria-label={label}>
      <ul className="grid gap-1">
        {ADMIN_LINKS.map(({ href, label, icon }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              aria-current={pathname === href ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-control px-4 py-2 text-sm wrap-break-word",
                isActiveAdminPath(pathname, href)
                  ? "bg-primary font-semibold text-on-primary"
                  : "font-medium text-muted hover:bg-blush hover:text-primary",
              )}
            >
              <Icon name={icon} />
              {label}
              {href === "/admin/messages" && (
                <ChatCount>
                  {(count) => (
                    <Badge className="ml-auto px-2 py-0.5">
                      {count}
                      <span className="sr-only"> tin mới</span>
                    </Badge>
                  )}
                </ChatCount>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function AdminSidebar() {
  const pathname = usePathname();
  const menuRef = useDismissibleDetails();

  function closeOnNavigate(event) {
    const disclosure = event.currentTarget.closest("details");
    if (disclosure) disclosure.open = false;
  }

  return (
    <>
      <aside className="sticky top-24 hidden rounded-control bg-surface p-2 lg:block">
        <p className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">
          Quản lý cửa hàng
        </p>
        <AdminNavigation label="Điều hướng quản trị" pathname={pathname} />
      </aside>
      <details ref={menuRef} className="relative z-10 rounded-control bg-surface p-1 lg:hidden">
        <summary className="min-h-11 cursor-pointer rounded-control px-3 py-3 text-sm font-semibold text-primary">
          Menu quản trị
        </summary>
        {/* Above the page, so that closing it does not move what is being pressed. */}
        <div className="absolute inset-x-0 top-full mt-1 rounded-control border border-border bg-surface p-2 shadow-panel">
          <AdminNavigation
            label="Điều hướng quản trị di động"
            pathname={pathname}
            onNavigate={closeOnNavigate}
          />
        </div>
      </details>
    </>
  );
}
