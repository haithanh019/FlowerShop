# 6.5.1 — Homepage

## Scope

Replace the temporary homepage previews with the public FlowerShop landing page. Retain the storefront shell, navigation, design tokens, authorization and security headers. The hero is an original decorative local SVG (not a product photograph); its intrinsic 720 × 600 size reserves space. The home page is server-rendered and makes no catalog API requests. Only existing `/products`, `/categories` and `/support` routes are linked. No fictional catalog, pricing, reviews, delivery promise or discount is shown. Product and category integration follows in 6.5.2–6.5.4.

## Regression preview

The existing UI preview markup is relocated to `/design-system-preview` with the same storefront shell. The server checks `FLOWERSHOP_UI_PREVIEW === "1"`; otherwise it calls `notFound()`. Dynamic rendering makes the flag a runtime setting. The route is not linked publicly and has `noindex, nofollow`; this is a feature flag, not an authorization mechanism. Do not set it in production. Playwright's Next server receives the flag automatically. For an optional local manual preview, set `$env:FLOWERSHOP_UI_PREVIEW="1"` before starting `npm run dev`, then stop the server and remove the variable (`Remove-Item Env:FLOWERSHOP_UI_PREVIEW`).

Tests for form, feedback, data states, landscape confirmation and mobile toast clearance move to this route; the original assertions are unchanged. The design-token test now targets the named hero section instead of assuming there is one section in the entire main element. Homepage metadata, accessibility, navigation and responsive checks continue against `/`.

## Acceptance

1. `npm run format` and `npm run check`.
2. `npm run test -- tests/components/home-page.test.jsx tests/components/design-system-preview.test.jsx`.
3. `npm run build` then `npm run test:e2e -- tests/e2e/homepage.spec.js`.
4. `npm run verify` with ports 3100/3101 available. Offline HTTPS fixture and explicit ESM scope remain unchanged.
5. Manually check home at 320, 390, 768 and 1440px. Verify no horizontal overflow, no clipped controls, keyboard focus, footer clearance and actual hero asset. Check `/design-system-preview` returns a not-found page with the flag unset. The production image is an illustration, not a listing.

Expected additions: five component tests (three homepage, two preview-gate) and five Playwright tests. The previous 441 Vitest and 74 Playwright tests remain; expected totals 446 and 79. Live connectivity tests remain separate. Preserve `onSubmit={(event) => handleSubmit(submit)(event)}`, block-bodied lifecycle hooks, ESM scope and the existing Tailwind loader. No new dependencies or changes to backend.

## Content (replaces the earlier sections)

From top to bottom: one banner with one button, the categories as round pictures with "Tất cả" at the end, "Khách khen nhiều" (up to 4 rated products in stock), "Gợi ý hôm nay" (8 products, sorted by the visitor), "Sản phẩm vừa xem" and the promises of the shop. On a phone the first products show without scrolling. All data is read in the browser through the public BFF; a part without data is left out.

`QuickAdd` on the picture of every product card adds one piece and answers with a notice that leads to the cart. A guest signs in and comes back to the product; an administrator does not see it.

## Side banners

`HomeSideBanners` fills the empty space beside the content on screens from 116rem (1856px). It follows the scrolling and stops above the footer.

- "Quà sinh nhật" opens the search for "sinh nhật", which finds the flowers with these words in their name.
- "Miễn phí giao" shows `FREE_SHIPPING_FROM` from `src/constants/shipping.js`. The Backend has no public endpoint for its delivery fees, so a unit test compares this amount with `Shipping` in `FlowerShop.API/appsettings.json`. A server that overrides `Shipping` needs the same amount here.
