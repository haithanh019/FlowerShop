# FlowerShop Web

Frontend of the FlowerShop single-shop / COD MVP.

## Development

Requirements: Node.js 24 LTS, npm, and the existing JavaScript Next.js App Router scaffold with Tailwind CSS 4. Keep the generated package.json, package-lock.json, ESLint and PostCSS configurations.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. For production verification, stop the dev server and run `npx eslint .`, `npm run build`, then `npm run start`.

## Configuration

Copy `.env.example` to `.env.local` if the file does not already exist. Adjust the API origin to the actual HTTPS launch URL. `BACKEND_API_URL` is reserved for the server-side BFF in Phase 6.2; this foundation does not make API requests. Never place JWT signing keys, connection strings, Cloudinary credentials, or bearer tokens in frontend environment files. Do not disable TLS verification.

## Structure

| Path | Responsibility |
| --- | --- |
| `src/app` | App Router pages, layouts and future BFF route handlers |
| `src/app/(storefront)` | Storefront routes without a URL prefix |
| `src/components` | Shared UI and layout components |
| `src/features` | Business-feature UI, hooks, services and mapping |
| `src/lib` | Shared API, auth and OData infrastructure |
| `src/hooks` | Shared React hooks |
| `src/constants` | Shared stable configuration and constants |
| `src/providers` | Shared React providers |
| `src/utils` | Shared pure helpers |
| `tests` | Future unit, component, integration and E2E tests |

Only introduce subfolders and dependencies when needed. The `.gitkeep` files reserve top-level directories until their first implementation. Use `@/` for imports from `src`. The backend remains authoritative for business rules, authentication, permissions, stock and pricing. No direct database access from the frontend.

## Backend baseline

- Repository: `haithanh019/FlowerShop`
- Accepted BE commit: `e918748f66704772cc4dbf4e3cdde8353b29c2e8`
- API inventory: `../docs/backend-api-contract.json`
- Integration guide: `../docs/frontend-integration-guide.md`
- Final addendum: `../docs/backend-frontend-handoff.md` (takes precedence over outdated guide statements)

## Current scope

6.1.2 — Folder Structure & Project Configuration. Home and not-found pages are foundation placeholders, not the final storefront. Auth, API integration, design system, testing framework, and admin routes are intentionally deferred to their roadmap steps.
