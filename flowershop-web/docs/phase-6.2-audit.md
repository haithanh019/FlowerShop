# Phase 6.2 — API connectivity and contract audit

Baseline: develop-FE `100a9cec7666c48d5d835db1dcb01f4208f8f239`; develop-BE `e918748f66704772cc4dbf4e3cdde8353b29c2e8`.

## Scope

- API registry: 63 actions, 57 REST, 6 OData; 9 Public, 27 Customer, 27 Admin.
- Static contract checks: API inventory, all 10 domain enums (45 values), OData DTO fields, sort allowlists, limits, entity sets and enabled query options. Source checks target the current explicit C# declarations, not a general C# parser or generated OpenAPI validation.
- Regression: environment, transport, BFF allowlist, error sanitization, OData builder, query cache, shared utilities and production build. Existing regression does not need a running backend.
- Live: health, OData metadata, all 7 public GET actions, REST/OData casing, filters/order/select/paging, conditional continuation, unauthorized direct reads, blocked BFF routes, rejected query and sanitized errors.
- No authenticated actions, uploads, mutations, checkout, database writes or credential use in this gate. It does not establish live coverage of all 63 actions. Auth and protected routes remain deferred.

## Run the gates (PowerShell)

From `flowershop-web`, stop any previous FE server. Run `npm run format` then `npm run verify`. This includes the five new offline OData source contract tests; it excludes `tests/live`.

Start the local ASP.NET Core API in Visual Studio using the HTTPS Development launch profile and a disposable/local development database. Verify the correct environment and database yourself. Do not use production data. Trust the development certificate with `dotnet dev-certs https --trust`; never set `NODE_TLS_REJECT_UNAUTHORIZED=0`.

For full public-action coverage, the local DB needs at least one active product with a visible category. Use existing fixtures or create the category and active product via the existing authorized local Admin API outside this read-only test. The gate never creates fixtures. No images/reviews are required; empty collections are valid and their individual DTO item fields are then not exercised. More than 20 active products are required to exercise real continuation. Without that data the test reports the conditional branch was not exercised, and mocked continuation tests remain the only evidence for that branch.

Start FE from the successful production build, in a separate PowerShell window:

```powershell
$env:NODE_USE_SYSTEM_CA = "1"
$env:BACKEND_API_URL = "https://localhost:7221"
npm run start -- --hostname 127.0.0.1 --port 3100
```

Set the same local HTTPS backend origin in the audit shell (adjust the port if your launch profile differs):

```powershell
$env:NODE_USE_SYSTEM_CA = "1"
$env:BACKEND_API_URL = "https://localhost:7221"
npm run test:live
```

Add the command once with `npm pkg set "scripts.test:live=vitest run --config vitest.live.config.mjs"`. The live config only discovers `tests/live`. The explicit environment variable overrides the Next.js `.env*` files; both shells must point to the same local backend. The test checks that its direct backend target is HTTPS loopback; it cannot independently prove the Next process's environment or the SQL database identity. Start the correct local processes yourself. No retries or TLS bypasses. Use Node 24.6+ for system CA support. Stop both servers after the run.

## Acceptance

- Existing `npm run verify` passes plus the 5 new offline tests (expected 222 Vitest, 4 Playwright).
- `npm run test:live` passes all 8 cases; record whether continuation and nonempty image/review rows were actually exercised.
- `git diff --check` passes; no BE changes or secrets; review `npm audit` results without force upgrades.
- Do not run live cases in the default CI regression job or against remote environments.

## Deferred risks

- BFF IP-based login/register rate limits and trusted proxy behavior must be reviewed before auth is exposed; current backend only rate-limits login/register, not public catalog reads.
- Cookie/session, CSRF, authenticated cache isolation and private endpoint authorization are Phase 6.4 work.
- Legacy timestamps lacking explicit offset require DTO-specific mapping after inspecting payloads; currency formatting cannot recover decimal precision already lost during JSON parsing.
- Live tests exercise selected DTO properties only, not a complete schema, deployment load test or production security audit. The nextLink branch and nonempty review/image rows depend on fixtures.
