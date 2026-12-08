# 6.4.5 — Customer & Admin Route Guards

Baseline: develop-FE a307570f649aa582d83b9e74ddd05448bb4bb021. Backend unchanged.

## Authorization boundary

- Customer-only: `/account`, `/cart`, `/checkout` (checkout is still a placeholder).
- Admin-only: `/admin`, `/admin/categories`, `/admin/products`, `/admin/orders`, `/admin/vouchers`, `/admin/reviews`.
- Each protected Server Component page calls `requireRouteRole` before rendering. Admin layout is presentation only, not the authorization boundary. Every future protected page, DAL function, Server Action and protected BFF endpoint must authorize independently before reading or mutating private data. Do not rely on client AuthProvider or layout cache.
- `headers()` opts these pages into request-time rendering; `verifySession` uses the existing no-store transport. React cache is request-scoped. No JWT, key, or private data is serialized to the browser. `next` accepts only exact allowlisted local protected paths. A guest redirects to login; the login success link offers the destination, which is verified again. Wrong role goes to `/forbidden`; verification outage goes to `/session-unavailable`. These are explanatory pages, not HTTP 403/503 API responses.
- Default HTTP loopback is for local development only. HTTPS loopback or deployment requires exact `AUTH_APP_ORIGIN`. Do not trust forwarded host/protocol. No auth bypass switches. Logout, private cache cleanup and expiry on an already open page remain 6.4.6. Backend stays authoritative for every protected request.

## Offline E2E fixture

Playwright starts the production Next server at 127.0.0.1:3100 and a read-only HTTPS fixture at 127.0.0.1:3101. Both ports must be free. `BACKEND_API_URL`, `AUTH_APP_ORIGIN` and `NODE_EXTRA_CA_CERTS` are overridden ONLY for the Playwright child server. The committed fixture certificate/key and signing key are PUBLIC TEST MATERIAL, not actual credentials; do not deploy them, add them to system trust, or set NODE_TLS_REJECT_UNAUTHORIZED=0. The test HTTPS backend only returns synthetic profile identity / empty AdminProducts response and never writes data. The mock validates fixture signatures, expiry and role; actual ASP.NET authentication requires live/manual verification. Browser-side response mocking alone cannot authorize server pages. Keep live tests separate from the offline server.

Existing layout E2E tests now authenticate with the appropriate fixture cookie before protected navigation; the actual assertions remain. The old client-only session navigation test now uses a real same-origin Session BFF with the test upstream. Admin component test mocks the server guard only in jsdom. No tests skipped, no increased hook timeout. React Hook Form retains explicit event wrapper; lifecycle hooks use block bodies.

## Verification

Run `npm run format`, `npm run check`, `npm run test -- tests/unit/route-access.test.js tests/components/admin-layout.test.jsx`, then `npm run verify`. Offline tests add six unit cases and seven browser cases. Stop dev servers on both ports first. No extra dependencies.

For local full-stack manual testing, stop the fixture/Playwright servers, run ASP.NET HTTPS and `npm run dev` with `NODE_USE_SYSTEM_CA=1` and correct `.env.local`. Test guest direct navigation, customer role, admin role, wrong roles, expired/invalid cookie and unavailable backend. Test a protected link after logging in. Use separate browser profiles for Customer/Admin. Do not expose or copy JWT values. No production database writes.
