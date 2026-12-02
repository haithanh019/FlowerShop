# FlowerShop — Backend to Frontend handoff

This is the final handoff addendum to the API inventory and frontend guide delivered in 5.13.5. It supersedes their earlier status and CORS statements: the owner reported full runtime/publish PASS (597 cases per Debug and Release); CORS and health checks were added in 5.13.6. Local manual acceptance remains pending until the final checklist is signed. Production has not been deployed.

## Source of truth

- docs/backend-api-contract.json: 63-action route inventory (not complete OpenAPI schema).
- docs/backend-api-inventory.md: reviewed routes, roles, request/response types and statuses.
- docs/frontend-integration-guide.md: request fields, enums and flows; read with this addendum.
- docs/backend-deployment-readiness.md: configuration, probes and deployment requirements. The 5.13.7 csproj change also excludes Production/Staging JSON from publish.
- docs/backend-final-acceptance.md: final scope and evidence/sign-off.
- Runtime discovery: Development `/openapi/v1.json` and `/odata/v1/$metadata`. Export with the existing export-backend-api-contract.ps1 script. Do not assume OpenAPI includes every OData action or IActionResult schema.

## Frontend baseline

Use Node.js + JavaScript as agreed; React/Next.js is the planned direction, not yet implemented or version-pinned by this BE release. Configure backend base URL per environment, local HTTPS profile https://localhost:7221 (confirm actual launch port). Keep secrets server-side. For a cross-origin development frontend at http://localhost:3000, add `Cors:AllowedOrigins:0` via API user secrets and restart API. Production requires exact HTTPS origins or a same-origin BFF; no wildcard or credentialed CORS. CORS is not authorization. Health endpoints /health/live and /health/ready are operational probes, not business data endpoints.

## Suggested FE work order (for the separate FE plan)

1. FE foundation: repository layout, environment config, routing, design system, reusable API client for REST/OData, ProblemDetails and empty/204 responses, auth state and role guards.
2. Customer storefront: category/product list, search/filter/sort/pagination, detail/images/reviews, registration/login.
3. Customer account: profile/address/default address; cart with stock/error feedback.
4. Checkout: server pricing, voucher preview, stable checkoutRequestId across ambiguous retry, COD, order history/detail/cancel. Never generate a new ID blindly after a lost response.
5. Customer review and notification features; use eligible orderItemId, polling/manual refresh for notifications (no push transport currently).
6. Admin dashboard: category/product/images/stock, order fulfillment/COD settlement, voucher terms/status, review moderation. Route guard is UI only; server authorization remains authoritative.
7. FE integration and acceptance: public/customer/admin journeys, error/expiry/403/409/429, responsive/accessibility, browser CORS, testing and deployment configuration. Do not add unimplemented API routes on the client.

Backend contract is frozen as an MVP baseline; any required additions discovered during FE integration should be tracked as deliberate BE changes with contract tests. Online payment, refresh token, password reset and real-time notifications are not available. No FE project or deployment is created by this handoff package.
