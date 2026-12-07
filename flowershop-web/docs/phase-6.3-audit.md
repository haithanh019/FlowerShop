# Phase 6.3 — Responsive & Design System Audit

## Scope and baseline

- FE baseline: `66dd070a1226ea91c5f76fdc792378d6dd70322a` (`develop-FE`).
- BE baseline: `e918748f66704772cc4dbf4e3cdde8353b29c2e8` (`develop-BE`).
- This gate does not modify the backend, dependencies, existing components or business logic.
- Admin/auth routes are placeholders, not implemented authentication or authorization. Do not deploy this foundation as a production-ready shop.

## Automated acceptance

Run from `flowershop-web` with the dev server stopped:

```sh
npm run format
npm run check
npm run build
npm run test:e2e -- tests/e2e/phase-6.3-audit.spec.js
npm run verify
```

The audit adds eight Chromium E2E cases to the existing regression suite:

| Cases | Checks                                                                                     |
| ----- | ------------------------------------------------------------------------------------------ |
| 4     | Storefront mobile bar and admin sidebar breakpoint boundaries: 767, 768, 1023, 1024 CSS px |
| 1     | Six storefront routes: landmarks, headings, named controls, skip-link target and overflow  |
| 1     | Six admin routes: landmarks, current navigation, noindex and isolation                     |
| 1     | Two auth routes and global not-found: layout isolation, home navigation and overflow       |
| 1     | Short landscape confirmation: native modal, viewport bounds, focus and Escape              |

Expected regression counts after this patch: 291 Vitest and 44 Playwright tests (335 total). The eight live connectivity tests are separate and previously accepted in Phase 6.2.8. No running backend is required for `npm run verify`. If the baseline test count differs, inspect the actual suite rather than changing assertions to force a pass.

The existing tests remain authoritative for design token contrast, CSS duration normalization, form validation, dialog behavior, toast placement, skeleton dimensions and reduced motion. Keep them all enabled.

## Manual acceptance checklist

Record the browser/device, viewport or zoom setting, and PASS/FAIL/not exercised. A manual check must not be marked PASS without observing it.

- Desktop: inspect the homepage at 1280–1440 CSS px; inspect the admin sidebar and each navigation destination.
- Mobile: inspect at 320 and 390 CSS px, and in landscape; open the account menu, submit a product keyword containing Vietnamese characters, and navigate the bottom bar.
- Keyboard: use Tab and Shift+Tab, check visible focus, skip-to-main links, modal cancellation and focus restoration. Ensure the fixed bar does not obscure the focused control.
- Zoom/reflow: test 200% browser zoom and increased text size. Check headings, controls, menus, error messages and footer for clipping or overlap. Do not suppress overflow to hide defects.
- Reduced motion: enable the OS/browser preference; check spinner and skeleton animations stop; verify normal animations return when the preference is disabled.
- Contrast: review existing palette assertions; check actual text, control borders and focus rings in context, including disabled states.
- Screen reader: with NVDA/VoiceOver if available, verify landmarks, accessible form labels, dialog name and description, status/error announcements and toast dismissal. Record untested cases explicitly.
- Physical mobile: if available, test iOS Safari safe area and browser chrome changes, Android Chrome, touch targets and toast placement above the fixed bar. Desktop viewport emulation is not evidence of physical-device compatibility.

## Final disposition

Phase 6.3 can be accepted for the development foundation after the regression gate passes and manual findings are recorded. Full WCAG conformance, cross-browser certification, production data rendering, session handling, authorization and private cache isolation are outside this gate. Any observed defect remains an open finding until corrected; unavailable manual environments should be carried forward to Phase 6.13.

The next phase is 6.4 — Authentication & Authorization. Before real protected data is connected, enforce server-side session and role checks, protected BFF routes, CSRF protection and private-cache isolation. The admin `noindex` metadata is not an access control.
