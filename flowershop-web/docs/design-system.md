# FlowerShop design system — 6.3.1

## Scope

This step establishes a light, floral, restrained visual foundation using the existing Tailwind CSS v4 CSS-first setup. No dependencies, backend changes, layout/provider changes, remote fonts, or new business features. The home and not-found screens are foundation examples, not the final storefront.

## Single source of truth

`src/styles/theme.css` defines semantic tokens via `@theme static`; `src/app/globals.css` imports the theme and sets base styles. Use semantic Tailwind utilities (`bg-background`, `bg-surface`, `text-foreground`, `text-primary`, `text-muted`, `border-border`, `rounded-control`, `rounded-panel`, `shadow-panel`, `max-w-content`, `font-display`) or CSS variables. Do not duplicate brand hex values in feature components. Preserve Tailwind's default spacing, type scale and responsive breakpoints.

| Role               | Token                      | Value                 |
| ------------------ | -------------------------- | --------------------- |
| Primary            | `primary`                  | `#1f6a8c`             |
| Primary hover      | `primary-hover`            | `#17526d`             |
| Primary content    | `on-primary`               | `#ffffff`             |
| Accent             | `accent`                   | `#80c4de`             |
| Accent content     | `on-accent`                | `#33241c`             |
| Counts             | `cherry`                   | `#c8232f`             |
| Stars              | `star`                     | `#c98200`             |
| Warm icons         | `leaf`                     | `#8a5a3c`             |
| Soft panel         | `blush`                    | `#e3f3fa`             |
| Footer, overlays   | `deep` / `on-deep`         | `#17384a` / `#e3f3fa` |
| Page               | `background`               | `#ffffff`             |
| Hover, admin page  | `subtle`                   | `#f5f0ec`             |
| Surface            | `surface`                  | `#ffffff`             |
| Body text          | `foreground`               | `#33241c`             |
| Secondary text     | `muted`                    | `#5f5650`             |
| Decorative divider | `border`                   | `#eadfd6`             |
| Control boundary   | `control-border`           | `#6f8791`             |
| Focus              | `focus`                    | `#17526d`             |
| Success            | `success` / `success-soft` | `#28623b` / `#e7f3e9` |
| Warning            | `warning` / `warning-soft` | `#805414` / `#fff3d7` |
| Danger             | `danger` / `danger-soft`   | `#b3261e` / `#fdecea` |
| Info               | `info` / `info-soft`       | `#285977` / `#e7f1f7` |

The colors come from the shop's logo: its light blue is the accent, its outline the brown text, its cherry the counts. The shop pages are white; prices are bold brown text and only controls and links are blue, so the main button of a screen stands out. Section titles use `SectionTitle`, page titles `PageTitle`. Use white text on primary and brown text on accent; white on the light blue is unreadable (1.9:1). Decorative borders are not intended to identify input controls. Use control-border for boundaries and focus for keyboard outlines on light surfaces. Future controls with dark backgrounds must verify focus contrast on their actual surrounding surfaces. Status colors must be accompanied by text or another non-color cue. Intended text pairs meet 4.5:1; boundary/focus pairs tested on light surfaces meet 3:1. This is not a comprehensive WCAG audit.

## Typography and layout

- Body: system-ui, Segoe UI, Arial, sans-serif. Display: Playfair Display (latin and vietnamese subsets), Times New Roman, serif (opt-in for headings). `next/font/google` downloads the files at build time and serves them from the app, so the browser never contacts Google; the first build needs network access. Georgia was replaced because it misplaces stacked Vietnamese diacritics such as ầ, ồ and ấ. Be Vietnam Pro for body text is still deferred.
- Spacing: Tailwind default `0.25rem` base unit; common increments 4, 8, 12, 16, 24, 32, 48 and 64px at default 16px root size.
- Responsive breakpoints: `sm` 40rem, `md` 48rem, `lg` 64rem, `xl` 80rem, `2xl` 96rem. Mobile-first. Content max width 87.5rem (1400px) via `max-w-content` when appropriate; foundation pages deliberately use `max-w-3xl`.
- Control radius 10px, panel radius 16px at default root size. Panel shadow is subtle and not a substitute for control boundaries.
- Light-only theme in this phase. Use motion duration variables for future transitions; reduced-motion preference sets them to zero. Other animations introduced later must honor the preference themselves. New pages, menus, lists and cards fade in with `animate-appear` (opacity only), sections and product tiles rise with `reveal` while the page scrolls (scroll-driven, no script), and pictures from the image host fade in through `FadeImage` once loaded. Do not remove keyboard focus outlines without an accessible replacement.

## Acceptance

From `flowershop-web`, stop any running frontend dev/start server, run `npm run format`, then `npm run verify`. The Playwright regression includes six new cases in `tests/e2e/design-tokens.spec.js`: actual compiled token values and contrast, applied body/utility styles, 320px and 1440px viewport checks, keyboard focus/navigation and reduced-motion/light-theme preferences. No backend is required. For an isolated check, run `npm run build` then `npm run test:e2e -- tests/e2e/design-tokens.spec.js`.

Continue with 6.3.2 (Button, Input, Select & Form Components). Avoid starting feature pages until their roadmap steps.
