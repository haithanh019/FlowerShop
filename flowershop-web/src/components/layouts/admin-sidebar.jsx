"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Badge from "@/components/ui/badge";
import Icon from "@/components/ui/icon";
import { ADMIN_LINKS } from "@/constants/admin-navigation";
import ChatCount from "@/features/chat/chat-count";
import { isActiveAdminPath } from "@/utils/admin-navigation";
import { cn } from "@/utils/cn";

// Phones have AdminBottomBar instead.
export default function AdminSidebar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Điều hướng quản trị"
      className="sticky top-24 rounded-panel border border-border bg-surface p-2 max-md:hidden"
    >
      <ul className="grid gap-1">
        {ADMIN_LINKS.map(({ href, label, icon }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              aria-current={pathname === href ? "page" : undefined}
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
