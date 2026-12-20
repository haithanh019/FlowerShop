"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/ui/icon";
import { ADMIN_LINKS } from "@/constants/admin-navigation";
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
                "flex min-h-11 items-center gap-3 rounded-full px-4 py-2 text-sm wrap-break-word",
                isActiveAdminPath(pathname, href)
                  ? "bg-primary font-semibold text-on-primary"
                  : "font-medium text-muted hover:bg-blush hover:text-primary",
              )}
            >
              <Icon name={icon} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function AdminSidebar() {
  const pathname = usePathname();

  function closeOnEscape(event) {
    const disclosure = event.currentTarget;
    if (event.key === "Escape" && disclosure.open) {
      event.preventDefault();
      disclosure.open = false;
      disclosure.querySelector("summary")?.focus();
    }
  }

  function closeOnNavigate(event) {
    const disclosure = event.currentTarget.closest("details");
    if (disclosure) disclosure.open = false;
  }

  return (
    <>
      <aside className="sticky top-24 hidden lg:block">
        <p className="mb-3 px-4 text-xs font-semibold uppercase tracking-wide text-muted">
          Quản lý cửa hàng
        </p>
        <AdminNavigation label="Điều hướng quản trị" pathname={pathname} />
      </aside>
      <details
        className="rounded-panel border border-border bg-surface p-1 lg:hidden"
        onKeyDown={closeOnEscape}
      >
        <summary className="min-h-11 cursor-pointer rounded-control px-3 py-3 text-sm font-semibold text-primary">
          Menu quản trị
        </summary>
        <div className="border-t border-border p-2">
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
