# Phase 6.4 – Authentication Security Audit

Baseline: FE `ef988cfdff833321816f9bd2fe969fdff3c3f41f`; BE `e918748f66704772cc4dbf4e3cdde8353b29c2e8`. Local acceptance is pending until all release gates pass.

## Security boundary

- Browser calls four dedicated same-origin auth routes: POST register, POST login, GET session, POST logout. The separate public BFF remains restricted to seven GET registry actions; the other 54 protected actions and two public auth actions are excluded.
- Auth writes require an exact allowed Origin, compatible Fetch Metadata, JSON and a maximum actual request body of 8 KiB. Zod rejects extra DTO fields. The session read also rejects explicitly foreign or null Origin headers, while allowing ordinary same-origin GET requests without an Origin header.
- The backend alone issues and validates HS256 JWTs, including issuer, audience, signature, expiration, active account and current role. FE decoding is only a routing hint. Each of the nine protected pages checks a backend-verified session before rendering. Never use AuthProvider as an authorization authority.
- Session response is an allowlisted projection (`authenticated`, `accountId` since 6.7, `role`, `expiresAtUtc`) or `{ authenticated: false }`. Auth responses use `Cache-Control: no-store`; session also varies by Cookie. No token or password is stored in web storage or exposed through JSON responses. HTTPS uses `__Host-flowershop-session` (Secure, HttpOnly, SameSite=Lax, Path=/, no Domain); HTTP loopback has a separate development cookie.
- Logout is a POST, idempotent and independent of upstream availability. The audit restores the logout action when the backend cannot verify the session, including on `/session-unavailable`.
- Logout, expiry, explicit refresh, cross-tab invalidation and loss of authenticated identity clear private query and mutation cache records. A full document navigation discards old router state; server-side authorization remains mandatory.
- Four response headers are added through Next configuration: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `Referrer-Policy: no-referrer`. The Tailwind Turbopack loader stays intact. The CSP directive prevents framing; it is not a comprehensive XSS policy. Since 6.13 the policy also limits scripts, styles, connections and forms to the own origin; inline scripts stay allowed because Next.js needs them without nonces.

## Verification

Run from `flowershop-web`:

```sh
npm run format
npm run check
npm run test -- tests/integration/auth-security-audit.test.js
npm run build
npm run test:e2e -- tests/e2e/auth-security-audit.spec.js
npm run verify
npm audit
```

The six new integration tests exercise public BFF inventory, explicit foreign Origin checks, header injection, same-origin compatibility, and cross-site mutation rejection. Five new E2E tests cover production response headers, injected bearer/role headers, isolated session projections, session read Origin rejection, and logout during upstream failure. The existing fixture listens only on loopback and uses test-only credentials; ports 3100 and 3101 must be free. No real database is involved. Existing tests remain unchanged. Never bypass TLS validation or the route guard to pass a test.

## Manual full-stack acceptance

Use the actual local backend and development database, never production. Set `BACKEND_API_URL` and trust the local development HTTPS certificate (`dotnet dev-certs https --trust`; Node 24.6+ `NODE_USE_SYSTEM_CA=1`). Do not reuse the offline fixture key/cert with the actual backend. Test customer and admin in separate browser contexts. Verify register 201, duplicate 409, login 200/invalid credentials 401, session projection and cookie flags, all nine role-protected routes, cross-tab logout, expiration, and a failed backend verification with logout available. Inspect DevTools without recording credentials or token values. Test real HTTPS deployment cookie flags before release. Do not treat offline fixture success as actual ASP.NET validation.

## Deferred gates and residual risks

- Backend has no token revocation or refresh endpoint. Logout cannot revoke a copied JWT; expiration remains bounded. Do not describe browser logout as server revocation.
- Reverse proxy and TLS: set canonical HTTPS `AUTH_APP_ORIGIN` in deployment. Verify no auth data is cached/logged at proxy/CDN, implement HSTS at the HTTPS deployment layer, confirm proxy Host validation and real cookie behavior. Loopback fallback is only for local use. No production release yet.
- BFF may collapse backend IP-based login/register rate limits into a shared address. Evaluate edge rate limiting and trusted proxy design before production; no trusting arbitrary forwarded headers. Account enumeration via existing duplicate-email registration response is a backend policy decision.
- Before introducing any private business data, establish an account/session-scoped private query key and revalidation lifecycle; current public projection does not identify same-role accounts with identical expiry. A missed storage event may leave old client state until revalidation, and same-role/expiry equality can prevent detecting the change. Never enable private caching based on role alone. Mutations already sent cannot be undone by removing cache entries; guard late callbacks against account changes. The current protected pages are data-free placeholders. Revisit this gate before Phase 6.6 and all private features, including private BFF.
- Extend `ROUTE_ROLES` and the server authorization checks whenever adding protected paths; exact path matching does not cover new dynamic descendants automatically. Every new private endpoint must enforce role and ownership server-side. Do not add private actions to the public BFF.
- Review a complete CSP (script/style/image/connect policies), dependency advisories, request limits, logging and penetration testing at Phase 6.13/6.14. No claim of complete OWASP compliance. Record `npm audit` results rather than running forced upgrades.
- Conventions: React Hook Form uses `onSubmit={(event) => handleSubmit(submit)(event)}`; Vitest lifecycle callbacks use block bodies (no accidental mock function return); settle deferred promises in `finally`; normalize CSS duration units.
