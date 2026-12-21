"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import CartCount from "@/features/cart/cart-count";
import UnreadCount from "@/features/notifications/unread-count";
import LogoutButton from "@/features/auth/logout-button";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import HeaderSearchInput from "@/components/layouts/header-search-input";
import { ACCOUNT_LINKS, CUSTOMER_LINKS, STOREFRONT_LINKS } from "@/constants/navigation";
import { useAuth } from "@/providers/auth-provider";
import { SITE } from "@/constants/site";
import { cn } from "@/utils/cn";
import { isActivePath } from "@/utils/navigation";

const actionClasses =
  "relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-2 text-sm font-medium text-white hover:bg-white/15";

function AccountMenu() {
  const { status, session, refreshSession } = useAuth();
  const links =
    session?.role === "Admin"
      ? [{ href: "/admin", label: "Quản trị cửa hàng" }]
      : session?.role === "Customer"
        ? CUSTOMER_LINKS
        : ACCOUNT_LINKS;
  function closeOnEscape(event) {
    if (event.key === "Escape" && event.currentTarget.open) {
      event.preventDefault();
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary")?.focus();
    }
  }

  return (
    <details className="relative" onKeyDown={closeOnEscape}>
      <summary
        aria-label="Tài khoản"
        className={cn(actionClasses, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}
      >
        <Icon name="user" />
      </summary>
      <div className="absolute top-full right-0 z-20 mt-2 w-56 rounded-control border border-border bg-surface p-1 shadow-panel [--color-focus:var(--color-primary-hover)]">
        {status === "unavailable" && (
          <div className="px-2 py-2 text-xs text-muted">
            <p>Không thể kiểm tra phiên.</p>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void refreshSession();
              }}
            >
              Thử lại
            </Button>
          </div>
        )}
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className="flex min-h-11 items-center rounded-control px-3 text-sm text-foreground hover:bg-blush hover:text-primary"
            onClick={(event) => {
              event.currentTarget.closest("details").open = false;
            }}
          >
            {label}
          </Link>
        ))}
        <LogoutButton className="w-full" />
      </div>
    </details>
  );
}

export default function CustomerHeader() {
  const pathname = usePathname();
  const { session } = useAuth();

  return (
    <header className="z-20 bg-primary text-white [--color-focus:var(--color-white)] md:sticky md:top-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded-control focus:bg-surface focus:p-3 focus:text-primary"
      >
        Đến nội dung chính
      </a>
      <div className="mx-auto max-w-content px-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 py-3 md:gap-x-8">
          <Link
            href="/"
            aria-label={`${SITE.name} – Trang chủ`}
            className="mr-auto flex min-h-11 min-w-0 items-center gap-1.5 font-display text-xl font-semibold text-white sm:text-2xl lg:mr-0"
          >
            <Icon name="flower" />
            <span>{SITE.name}</span>
          </Link>
          <nav aria-label="Điều hướng cửa hàng" className="hidden gap-x-7 md:flex">
            {STOREFRONT_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border-b-2 text-sm font-medium hover:border-white",
                  isActivePath(pathname, href)
                    ? "border-white text-white"
                    : "border-transparent text-white/90",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-1 lg:order-last">
            <AccountMenu />
            {session?.role === "Customer" && (
              <Link
                href="/notifications"
                prefetch={false}
                className={cn(actionClasses, "max-sm:hidden")}
              >
                <Icon name="bell" />
                <span className="sr-only">Thông báo</span>
                <UnreadCount accountId={session.accountId} />
              </Link>
            )}
            <Link href="/cart" prefetch={false} className={actionClasses}>
              <Icon name="cart" />
              <span className="sr-only">Giỏ hàng</span>
              {session?.role === "Customer" && <CartCount accountId={session.accountId} />}
            </Link>
          </div>
          <form
            action="/products"
            method="get"
            role="search"
            aria-label="Tìm kiếm sản phẩm"
            className="relative w-full min-w-0 lg:w-auto lg:flex-1"
          >
            <HeaderSearchInput />
            <Button
              type="submit"
              variant="ghost"
              aria-label="Tìm kiếm"
              className="absolute inset-y-0 right-0 w-12 px-0! [--color-focus:var(--color-primary-hover)]"
            >
              <Icon name="search" />
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
