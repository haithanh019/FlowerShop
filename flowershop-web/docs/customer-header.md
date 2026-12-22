# 6.3.5 — Customer Header & Navigation

The storefront route group owns the customer header. Root layout, providers, API/BFF, Tailwind loader and design tokens remain unchanged. Auth pages use the separate `(auth)` route group. The global not-found page remains at the root.

## Navigation contract

- `/`: current foundation homepage; all three design-system previews remain.
- `/products?q=...`: placeholder accepts a single search term, trims it and caps it at 250 UTF-16 units. A native GET form handles URL encoding. It deliberately does not run a product search yet; Phase 6.5 implements data retrieval.
- `/categories`, `/cart`: temporary placeholder pages replaced by their feature phases.
- `/login`, `/register`: temporary auth pages, not real login or registration; no credentials collected. Replace them in Phase 6.4. No session or cart count is simulated.

`CustomerHeader` uses semantic banner, navigation, search landmarks, links and native `details`/`summary` for account disclosure. The account menu closes on Escape, on a press outside it, when the focus moves on, and on link activation (`useDismissibleDetails`). From `md` the header is sticky and holds the account menu, the notifications and the cart, with words beside the icons from `xl`. On a phone it is one row of about 60px: the logo, the search field and the notifications of a signed-in customer; everything else is in the bar at the bottom (see `customer-footer.md`). Skip link targets `main#main-content`; subsequent storefront pages must preserve that target and `tabIndex={-1}`. The decorative SVG icons have no accessible names; parent actions are labelled. Active nested route styling is separate from exact `aria-current="page"`.

No new dependency, API request, backend change, fake categories, stock, or cart quantity. Header icons are local inline SVGs; the planned icon library can be introduced when needed. No business feature is considered implemented merely because a placeholder route exists.

## Verification

Run `npm run format`, `npm run check`, `npm run test -- tests/unit/navigation.test.js tests/components/customer-header.test.jsx`, and `npm run verify`. Stop dev server before the full gate. New tests: 4 unit, 5 component, 5 Playwright; the earlier tests remain unchanged. Inspect 320px, tablet and desktop widths manually; verify keyboard Escape, search and skip link. No backend needed.

## Quick links

From `2xl` (96rem) `QuickLinks` offers the cart and, after scrolling, the way back to the top, above the chat button (see `chat.md`). It sits in the free space at the right of the content on every storefront page. Narrower screens have no such space; there the header has the cart. Both use `CartLink`, so the numbers are always equal. An administrator gets no cart.

Notices open in the top right corner (see `feedback-components.md`), so they never cover the chat button, the open chat or the quick links.
