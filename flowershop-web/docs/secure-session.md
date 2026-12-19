# 6.4.4 — Secure session and JWT integration

Baseline FE: `e167932c1a2c03566a35674b61c6a878cbe8cecb`. Backend: `e918748f66704772cc4dbf4e3cdde8353b29c2e8`.

## Security boundary

The existing Login BFF writes an HttpOnly host-only session cookie. The new `GET /api/auth/session` selects the cookie name from the canonical `AUTH_APP_ORIGIN` (HTTPS deployment) or trusted loopback request scheme/Host. It does not accept a bearer token, role or user ID from a query parameter. Duplicate cookies and malformed or expired tokens fail closed. JWT decoding is an untrusted routing hint only, not signature verification.

The server checks Customer tokens using `profile.get` and Admin tokens using `adminProducts.list` with `$top=1&$select=Id`. These endpoints are restricted to their corresponding roles. ASP.NET JwtAuthenticationExtensions and JwtUserValidationEvents validate the signature, issuer, audience, algorithm, lifetime, subject, active user and current role. Never copy the backend HS256 key into FE configuration. The customer profile subject must match the token; admin list data is discarded. The expiry check is repeated after the request. A successful protected API response is the basis for the verified role.

`verifySession` is a server implementation, not a client helper; import it only from server entry points. It returns an internal token for future guards. Only `handleSession` projects the public DTO: `{ authenticated: false }` or `{ authenticated: true, accountId, role, expiresAtUtc }` (`accountId` was added in 6.7 so that public pages can send account-scoped private requests and so that a change between two accounts of the same role is detected). No JWT, profile or admin data is serialized. HTTP failures use safe codes; 401/403 and missing customer profile become guest, infrastructure failures are distinct 502/503/504 errors. Responses are no-store and vary by Cookie. No automatic retry, no token in local/session storage, no token renewal.

## Client integration

Root QueryProvider wraps AuthProvider. Session is kept in a dedicated non-persisted TanStack Query cache. It is refreshed on login success, window focus, reconnect or explicit retry. After expiry the UI drops the session using a timer. Timers and client clocks are UX hints, not authorization. Backend must revalidate every protected operation. Until next step, admin and account routes are public placeholders without private data or actions. No protected BFF catch-all is enabled. Logout and private-cache clearing are scheduled for 6.4.6; no private query cache exists yet. The role-specific probe is an interim choice to avoid backend changes; reevaluate load and a dedicated lightweight session endpoint before production.

## Regression conventions

- React Hook Form: `onSubmit={(event) => handleSubmit(submit)(event)}`.
- Vitest lifecycle hooks use block bodies without accidental return values.
- Deferred promises must settle; do not mask hook failures by increasing hookTimeout.
- CSS assertions compare normalized values, not serialized units.

## Verify

Run `npm run format`, `npm run check`, the new unit/integration/component tests, then `npm run verify`. Offline tests mock upstream responses and never create users or mutate the database. Real session endpoint guest tests need no backend. E2E authenticated UI cases mock the public session API.

For manual integration, start the backend on HTTPS 7221, set `NODE_USE_SYSTEM_CA=1`, start FE on loopback, then log in as an existing test Customer or Admin. Visit the homepage and inspect the account menu. Network `GET /api/auth/session` should return only the public projection with Cache-Control no-store. Clear the local session cookie or use a separate browser context for the other account. An expired/modified token must not yield an authenticated result. Stop backend with a valid cookie and refresh to see unavailable state, not a false authenticated result. Never paste actual credentials or cookies into logs. For production set `AUTH_APP_ORIGIN` to the exact public HTTPS origin without trailing slash; do not rely on forwarded host/proto. Local HTTP loopback is only for development. Use a local development database, not production.
