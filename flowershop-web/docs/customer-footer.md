# 6.3.6 — Customer Footer & Mobile Navigation

Storefront Layout composes Header, page content, Footer and a fixed mobile bar. Auth and global 404 keep their own layouts. `FOOTER_LINKS` reuses the three storefront links and adds Cart; `SUPPORT_LINKS` points to actual local placeholder pages. No commercial policies, cart counts or account state are invented. Replace the placeholders with approved content during feature development.

## Responsive behavior

Below Tailwind `md` (48rem), the bar is fixed at the bottom with Trang chủ, Sản phẩm, Nhắn tiệm (opens the chat in place), Giỏ hàng with its count, and Tài khoản, which stays marked on the orders, reviews and notifications. An administrator gets Quản trị instead of Tài khoản. Signing out on a phone is at the end of `/account`. Its 3.75rem row, top border and `env(safe-area-inset-bottom, 0px)` are reserved in Storefront Layout through `--storefront-nav-clearance`. The same root-scoped variable sets scroll padding. At `md` and above, and on non-storefront routes, the clearance is zero. Safe area behavior on actual iOS devices requires later device validation. No viewport restrictions or forced zoom disabling.

Native links have accessible text, decorative SVG icons and exact-page `aria-current`. Nested paths are visually highlighted without a false current-page claim. Footer navigation landmarks have distinct accessible names. Header behavior is unchanged. The footer shows the address (also as it was before the merger of 2025), the phone number, the map link and the Facebook page of the shop from `SITE`, and deliberately omits unapproved email, legal commitments and opening hours.

## Verification

Run `npm run format`, `npm run check`, `npm run test -- tests/components/customer-layout.test.jsx`, and `npm run verify`. The five new E2E cases cover desktop, mobile route state, 320px and 767px clearance including toasts, and route-group isolation. No live backend or new dependency is required. Confirm the fixed navigation does not obscure footer links or notifications at browser zoom, and verify physical devices in 6.3.8.
