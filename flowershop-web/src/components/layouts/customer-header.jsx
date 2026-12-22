"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import CartPreview from "@/features/cart/cart-preview";
import ChatButton from "@/features/chat/chat-button";
import NotificationBell from "@/features/notifications/notification-bell";
import LogoutButton from "@/features/auth/logout-button";
import Brand from "@/components/common/brand";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import HeaderSearchInput from "@/components/layouts/header-search-input";
import CartLink from "@/components/layouts/cart-link";
import { ACCOUNT_LINKS, CUSTOMER_LINKS, STOREFRONT_LINKS } from "@/constants/navigation";
import { useDismissibleDetails } from "@/hooks/use-dismissible-details";
import { useAuth } from "@/providers/auth-provider";
import { SITE } from "@/constants/site";
import { cn } from "@/utils/cn";
import { isActivePath } from "@/utils/navigation";

const actionClasses =
  "relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-2 text-sm font-medium text-on-accent hover:bg-white/30 xl:[--icon-center:1.125rem]";

// Words beside the icons where the row has room for them.
const labelClasses = "max-xl:sr-only";

function AccountMenu() {
  const menuRef = useDismissibleDetails();
  const { status, session, refreshSession } = useAuth();
  const links =
    session?.role === "Admin"
      ? [{ href: "/admin", label: "Quản trị cửa hàng" }]
      : session?.role === "Customer"
        ? CUSTOMER_LINKS
        : ACCOUNT_LINKS;

  return (
    <details ref={menuRef} className="relative">
      <summary
        aria-label="Tài khoản"
        className={cn(actionClasses, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}
      >
        <Icon name="user" />
        <span className={labelClasses}>Tài khoản</span>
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
  const cartLink = (
    <CartLink className={actionClasses}>
      <span className={labelClasses}>Giỏ hàng</span>
    </CartLink>
  );

  return (
    <header className="z-20 bg-accent text-on-accent [--color-focus:var(--color-on-accent)] md:sticky md:top-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded-control focus:bg-surface focus:p-3 focus:text-primary"
      >
        Đến nội dung chính
      </a>
      <div className="mx-auto max-w-content px-4 sm:px-6">
        <div className="relative flex items-center gap-x-3 gap-y-3 py-1.5 md:flex-wrap md:gap-x-8 md:py-3">
          <Link
            href="/"
            aria-label={`${SITE.name} – Trang chủ`}
            className="flex min-h-11 shrink-0 items-center gap-2 font-display text-2xl font-semibold"
          >
            <Brand nameClassName="max-md:hidden" />
          </Link>
          <nav aria-label="Điều hướng cửa hàng" className="hidden gap-x-7 md:flex">
            {STOREFRONT_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center border-b-2 text-sm font-medium hover:border-on-accent",
                  isActivePath(pathname, href) ? "border-on-accent" : "border-transparent",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
          <form
            action="/products"
            method="get"
            role="search"
            aria-label="Tìm kiếm sản phẩm"
            className="relative min-w-0 flex-1 md:max-lg:order-last md:max-lg:basis-full"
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
          <div className="flex items-center gap-1 max-md:contents md:ml-auto lg:ml-0">
            {/* On a phone the bar at the bottom has the account, the chat and the cart. */}
            <div className="hidden md:block">
              <AccountMenu />
            </div>
            {session?.role === "Customer" && (
              <NotificationBell accountId={session.accountId} className={actionClasses} />
            )}
            <div className="hidden items-center gap-1 md:flex">
              <ChatButton className={actionClasses} labelClassName={labelClasses} />
              {session?.role === "Customer" ? (
                <CartPreview accountId={session.accountId}>{cartLink}</CartPreview>
              ) : (
                cartLink
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
