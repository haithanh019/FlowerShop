"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BOTTOM_BAR_CLASSES, tabClasses } from "@/components/layouts/bottom-tab";
import CartLink from "@/components/layouts/cart-link";
import Icon from "@/components/ui/icon";
import { CUSTOMER_LINKS } from "@/constants/navigation";
import ChatButton from "@/features/chat/chat-button";
import { useAuth } from "@/providers/auth-provider";
import { isActivePath } from "@/utils/navigation";

// The whole shop within reach of the thumb. The categories are on the home page and in the filters.
export default function MobileNavigation() {
  const pathname = usePathname();
  const isShop = useAuth().session?.role === "Admin";
  const account = isShop
    ? { href: "/admin", label: "Quản trị", active: false }
    : {
        href: "/account",
        label: "Tài khoản",
        active: CUSTOMER_LINKS.some(({ href }) => isActivePath(pathname, href)),
      };
  const tab = (href, active = isActivePath(pathname, href)) => ({
    href,
    "aria-current": pathname === href ? "page" : undefined,
    className: tabClasses(active),
  });

  return (
    <nav aria-label="Điều hướng di động" data-mobile-navigation className={BOTTOM_BAR_CLASSES}>
      <ul className="grid h-(--mobile-nav-height) grid-cols-5 *:min-w-0">
        <li>
          <Link {...tab("/")}>
            <Icon name="home" />
            Trang chủ
          </Link>
        </li>
        <li>
          <Link {...tab("/products")}>
            <Icon name="flower" />
            Sản phẩm
          </Link>
        </li>
        <li>
          <ChatButton className={tabClasses(false)} />
        </li>
        <li>
          <CartLink {...tab("/cart")}>Giỏ hàng</CartLink>
        </li>
        <li>
          <Link {...tab(account.href, account.active)} prefetch={false}>
            <Icon name="user" />
            {account.label}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
