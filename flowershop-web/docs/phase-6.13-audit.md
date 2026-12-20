# Phase 6.13 — Overall QA

## Result

- Every public, customer and administrator page was opened against the local Backend at 320 px and 1280 px. Checked: horizontal overflow, one `h1` and one `main`, heading order, duplicate ids, labels of form controls, names of links and buttons, broken images, console errors. Nothing was found.
- The live runs covered placing, cancelling, fulfilling and paying an order, reviews, notifications, vouchers, moderation, categories, products, stock and images, with realistic values only.
- `npm audit --omit=dev` reported no vulnerabilities on 2026-12-20.

## Changes

- `src/app/error.jsx` and `src/app/global-error.jsx` show a Vietnamese page with a retry button when a page cannot render. The cause goes to the browser console only.
- The Content Security Policy now limits scripts, styles, connections and forms to the own origin. Images may come from any HTTPS host.
- The unused route placeholders were removed.

## Development mode reloads endlessly

When `npm run dev` keeps reloading a page ("HMR hash mismatch"), the Turbopack cache is stale. Stop the server, delete `.next/dev` and start again.

## Known limits

- The Backend gives no quote of the shipping fee and the total without a voucher.
- The product list has no image address. Each card therefore asks for its own photo shortly before it is seen, at most three at a time. One address in the list DTO would save these requests.
- Screen readers were not tested by a person. The automated checks do not replace the [manual checklist](phase-6.3-audit.md).
