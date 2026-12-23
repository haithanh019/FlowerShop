# 6.3.7 — Admin Sidebar & Layout

Baseline: develop-FE `57792e321af11184a5a543678a1c8460c1910ade`.

## Scope

The admin shell has a dedicated header, a desktop sidebar from `lg` (1024px at the default font size), a native mobile disclosure below `lg`, and a single focusable main landmark. The dashboard displays no metrics, user data or fabricated records. Root providers and storefront layouts are unchanged. No new dependencies or API calls.

| Route               | Purpose                                                 |
| ------------------- | ------------------------------------------------------- |
| `/admin`            | Dashboard foundation                                    |
| `/admin/categories` | Category management foundation                          |
| `/admin/products`   | Product management foundation (stock and images later)  |
| `/admin/orders`     | Order management foundation (COD and fulfillment later) |
| `/admin/vouchers`   | Voucher management foundation                           |
| `/admin/reviews`    | Review moderation foundation                            |

The table shows the state at 6.3.7. All features are implemented since 6.12; see [orders](admin-orders.md), [vouchers and reviews](admin-vouchers-reviews.md) and [catalog](admin-catalog.md).

## Security boundary

At 6.3.7 these read-only layout fixtures were intentionally public for local development. `robots: { index: false, follow: false }` is indexing guidance, not access control. Do not deploy them as a secured admin portal. Phase 6.4 added server-side session and Admin authorization checks before any protected feature or backend data is exposed. Backend authorization remains authoritative; no protected BFF endpoint is enabled by this change. There is no fabricated account, role or logout state.

## Navigation and accessibility

The dashboard matches exactly; feature routes highlight descendants and use `aria-current=page` only on exact matches. The mobile menu opens over the page (not a modal); Escape closes it and restores focus, and a press outside closes it. Selecting a destination closes it. Keyboard skip navigation targets `#admin-main-content`. Desktop and mobile navigation landmarks are separately named. No fixed bottom bar is present in the admin layout (changed below).

## Verification

```sh
npm run format
npm run check
npm run test -- tests/unit/admin-navigation.test.js tests/components/admin-layout.test.jsx
npm run verify
```

New tests: 3 unit, 7 component, 5 Playwright. Expected totals: 291 Vitest, 36 Playwright, 8 separate previously accepted live tests. The tests use no backend data. Full execution is required on the project environment before acceptance.

## Overview, work list and phone bar (since 10.7)

The sidebar shows from `md` (768px). Phones have `AdminBottomBar`: the four daily pages, and the rest with the logout behind "Thêm".

`/admin?status=1` or `?payment=6` lists the orders of one step, by default the new ones, each with its products, district and the one button that takes it further (`OrderStep`, shared with the order page). The products and address come from `adminOrders.detail` of each listed order. The number tiles above count every step (`adminOrders.list` with `pageSize=1`) and choose the list. Shortcuts to the six sections close the page. The page also lists up to five products for sale with a stock of five or less.

Revenue stands first: `adminOrders.revenue` gives today, the last 7 days, this month and each of the last 30 days. It counts payments that are paid and not returned, by the day they were paid in Vietnam time. The Backend adds everything up; the page only draws it. Its key is under `adminOrdersKey`, so collecting cash refreshes it.
