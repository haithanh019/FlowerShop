"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import CartCount from "@/features/cart/cart-count";
import UnreadCount from "@/features/notifications/unread-count";
import LogoutButton from "@/features/auth/logout-button";
import Button from "@/components/ui/button";
import HeaderSearchInput from "@/components/layouts/header-search-input";
import { ACCOUNT_LINKS, CUSTOMER_LINKS, STOREFRONT_LINKS } from "@/constants/navigation";
import { useAuth } from "@/providers/auth-provider";
import { SITE } from "@/constants/site";
import { cn } from "@/utils/cn";
import { isActivePath } from "@/utils/navigation";

function HeaderIcon({ name }) {
  const paths = {
    flower: (
      <>
        <path d="M12 8C5 1 1 11 8 12c-7 5 2 11 4 4 2 7 11 1 4-4 7-1 3-11-4-4Z" />
        <circle cx="12" cy="12" r="2" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
      </>
    ),
    cart: (
      <>
        <path d="M3 4h2l2.5 12h11l3-9H6" />
        <circle cx="9" cy="20" r="1" />
        <circle cx="18" cy="20" r="1" />
      </>
    ),
    bell: (
      <>
        <path d="M6 17V10a6 6 0 0 1 12 0v7l1.5 1.5h-15L6 17Z" />
        <path d="M10 21h4" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="size-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

const actionClasses =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-2 text-sm font-medium text-foreground hover:bg-blush hover:text-primary";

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
        <HeaderIcon name="user" />
      </summary>
      <div className="absolute top-full right-0 z-20 mt-2 w-40 rounded-control border border-border bg-surface p-1 shadow-panel">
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
            className="flex min-h-11 items-center rounded-control px-3 text-sm text-foreground hover:bg-background"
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
    <header className="z-20 border-b border-border bg-surface/95 backdrop-blur md:sticky md:top-0">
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
            className="mr-auto flex min-h-11 min-w-0 items-center gap-1.5 font-display text-xl font-semibold text-primary sm:text-2xl"
          >
            <HeaderIcon name="flower" />
            <span>{SITE.name}</span>
          </Link>
          <nav aria-label="Điều hướng cửa hàng" className="hidden gap-x-7 md:flex">
            {STOREFRONT_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border-b-2 text-sm font-medium hover:text-primary",
                  isActivePath(pathname, href)
                    ? "border-primary text-primary"
                    : "border-transparent text-foreground",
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
                <HeaderIcon name="bell" />
                <span className="sr-only">Thông báo</span>
                <UnreadCount accountId={session.accountId} />
              </Link>
            )}
            <Link href="/cart" prefetch={false} className={actionClasses}>
              <HeaderIcon name="cart" />
              <span className="sr-only">Giỏ hàng</span>
              {session?.role === "Customer" && <CartCount accountId={session.accountId} />}
            </Link>
          </div>
          <form
            action="/products"
            method="get"
            role="search"
            aria-label="Tìm kiếm sản phẩm"
            className="relative w-full min-w-0 lg:w-72"
          >
            <HeaderSearchInput />
            <Button
              type="submit"
              variant="ghost"
              aria-label="Tìm kiếm"
              className="absolute inset-y-0 right-0 w-12 rounded-full! px-0!"
            >
              <HeaderIcon name="search" />
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
