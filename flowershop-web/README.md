# FlowerShop Web

Frontend of the FlowerShop single-shop / COD MVP.

## Development

Requirements: Node.js 24 LTS (24.6+ for system CA support), npm, and the existing JavaScript Next.js App Router scaffold with Tailwind CSS 4. Use the committed package-lock.json.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. For production verification, stop the dev server and run `npm run verify`.

## Code quality and testing

| Command                   | Purpose                                                |
| ------------------------- | ------------------------------------------------------ |
| `npm run lint`            | Lint with zero warnings allowed                        |
| `npm run lint:fix`        | Apply available ESLint fixes                           |
| `npm run format`          | Format supported files                                 |
| `npm run format:check`    | Verify formatting without writing files                |
| `npm run check`           | Run lint and formatting checks                         |
| `npm run test`            | Offline unit, component and integration tests          |
| `npm run test:watch`      | Vitest watch mode                                      |
| `npm run test:coverage`   | Offline tests and coverage                             |
| `npm run test:e2e`        | Playwright production-server tests; build first        |
| `npm run test:e2e:report` | Open Playwright HTML report                            |
| `npm run verify`          | Offline regression, build and Playwright               |
| `npm run test:live`       | Opt-in local backend/BFF connectivity audit; see below |

Use UTF-8, LF, two spaces, double quotes, semicolons, and a 100-character target line width. Run `npm run format` before `npm run check`. Use `.jsx` for files containing JSX and `.js` for other JavaScript modules. Do not format generated output or secrets. Commit package.json and package-lock.json together when dependencies change.

## Configuration

Copy `.env.example` to `.env.local` if the file does not already exist. Adjust the API origin to the actual HTTPS launch URL. `BACKEND_API_URL` is server-only. The public BFF exposes only the seven public GET actions. Never place JWT signing keys, connection strings, Cloudinary credentials, or bearer tokens in frontend environment files. Do not disable TLS verification.

### Run against the local Backend

Start the Backend with its HTTPS profile, then from `flowershop-web`:

```powershell
if (-not (Test-Path ".env.local")) { Copy-Item ".env.example" ".env.local" }
$env:NODE_USE_SYSTEM_CA = "1"
npm run dev
```

`.env.local` is created once. `NODE_USE_SYSTEM_CA` lets Node.js trust the ASP.NET Core development certificate from the Windows store (`dotnet dev-certs https --trust`); Node.js reads it at startup, so set it in every new terminal, not in `.env.local`.

| Message on the page                | BFF code              | Usual cause                                               |
| ---------------------------------- | --------------------- | --------------------------------------------------------- |
| "Dịch vụ tạm thời không khả dụng." | 503 `BFF_UNAVAILABLE` | `BACKEND_API_URL` is missing or invalid                   |
| Connection error                   | 502 `NETWORK_ERROR`   | Backend is not running, or its certificate is not trusted |

## Structure

| Path                   | Responsibility                                          |
| ---------------------- | ------------------------------------------------------- |
| `src/app`              | App Router pages, layouts and BFF route handlers        |
| `src/app/(storefront)` | Storefront routes without a URL prefix                  |
| `src/components`       | Shared UI and layout components                         |
| `src/features`         | Business-feature UI, hooks, services and mapping        |
| `src/lib`              | Shared API, config, OData and query infrastructure      |
| `src/hooks`            | Shared React hooks                                      |
| `src/constants`        | Shared stable configuration and domain enums            |
| `src/providers`        | Shared React providers                                  |
| `src/utils`            | Shared pure helpers                                     |
| `tests`                | Unit, component, integration, E2E and opt-in live tests |

Only introduce subfolders and dependencies when needed. The `.gitkeep` files reserve top-level directories until their first implementation. Use `@/` for imports from `src`. The backend remains authoritative for business rules, authentication, permissions, stock and pricing. No direct database access from the frontend.

## Backend baseline

- Repository: `haithanh019/FlowerShop`
- Accepted BE commit: `e918748f66704772cc4dbf4e3cdde8353b29c2e8`
- API inventory: `../docs/backend-api-contract.json`
- Integration guide: `../docs/frontend-integration-guide.md`
- Final addendum: `../docs/backend-frontend-handoff.md` (takes precedence over outdated guide statements)

## Current scope

Phase 6.14 — Deployment preparation; see [Deployment](docs/deployment.md) and the [overall QA record](docs/phase-6.13-audit.md). Phase 6.4 authentication and authorization remain in place. The public homepage now presents the FlowerShop brand and links to the existing product, category and support routes. Category and product pages read the live catalog through the public BFF; no sample products or prices are displayed. See [Products](docs/products.md), [Categories](docs/categories.md) and [SEO](docs/seo.md). Signed-in customers can update their profile and manage delivery addresses at `/account`; see [Private BFF, profile and addresses](docs/private-bff.md). They can add products to the cart and change it at `/cart`; see [Cart](docs/cart.md). Orders are placed at `/checkout`; see [Checkout](docs/checkout.md). Placed orders are at `/orders`; see [Orders](docs/orders.md). Customers review delivered items at `/reviews`; see [Reviews](docs/reviews.md). Order updates arrive at `/notifications`; see [Notifications](docs/notifications.md). Administrators work at `/admin`; see [Admin orders](docs/admin-orders.md), [Admin vouchers and reviews](docs/admin-vouchers-reviews.md) and [Admin catalog](docs/admin-catalog.md). The Design System previews are isolated at `/design-system-preview` and require the server-only `FLOWERSHOP_UI_PREVIEW=1` flag, set by the offline Playwright server only by default. Do not enable this flag on a deployed store.

See [Homepage implementation and regression migration](docs/homepage.md).

See [Authentication security audit](docs/phase-6.4-audit.md) for release gates, security limitations and prerequisites for private business features. The offline Playwright gate starts a local HTTPS fixture on port 3101 and Next.js on port 3100; it does not use a database. Never use the fixture certificates or keys in production.

See [Phase 6.3 audit and manual accessibility checklist](docs/phase-6.3-audit.md) and [Phase 6.2 audit and live test instructions](docs/phase-6.2-audit.md). Run the live gate only against local processes and a local development database with suitable fixtures. It is intentionally separate from the offline regression gate.
