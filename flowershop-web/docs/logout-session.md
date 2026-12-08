# 6.4.6 – Logout & Session Expiration

## Contract

- `POST /api/auth/logout` with JSON `{}`, same-origin credentials and accepted Origin/Fetch Metadata.
- Success: `204 No Content`, `Cache-Control: no-store`, matching session cookie with `Max-Age=0` and past `Expires`. No JWT or Backend mutation. Idempotent for absent/invalid cookies.
- Reject foreign/missing Origin, non-POST, non-JSON, query parameters, invalid or oversized JSON and extra fields before setting a cookie.
- HTTPS uses `__Host-flowershop-session` with Secure; HTTP loopback uses `flowershop-session-dev`. The deployment's canonical `AUTH_APP_ORIGIN` must be HTTPS. Clear only the cookie belonging to the configured origin and scheme.
- No server-side JWT revocation or refresh token exists. A copied JWT remains subject to the Backend's lifetime and active-account/role validation. Clearing cookies does not revoke a token or cancel a Backend mutation already sent.

## UI lifecycle

- Logout is available in authenticated Customer and Admin headers. A shared promise deduplicates simultaneous requests. Successful logout removes private cache, updates session to guest, announces a non-secret change event, and replaces the document with `/` (discarding the old router cache).
- Explicit HTTP rejection does not claim logout success. Uncertain transport/server errors trigger session revalidation; users can retry when appropriate. Safe localized toast only.
- Login success still refreshes the session; it also sends the same change signal to other tabs. The continuation and home links perform full document navigation to avoid a previous account's router cache.
- Storage events carry only the literal `changed` and are removed immediately; no JWT, role, identity, credentials or profile data is stored. Other tabs recheck the Backend, and reload protected documents. If browser storage is disabled, window focus/reconnect verification remains available.
- Session expiry cancels in-flight session checks before replacing stale state with guest. A late expired response is also rejected. Protected-route UI is hidden while verifying or logging out, and guest/wrong-role/unavailable states navigate using the existing allowlist policy. A restored BFCache document is revalidated; protected documents reload.
- The client boundary is UX only. Every protected page must continue to call `requireRouteRole`. Every protected API must separately authorize at the Backend. Do not put sensitive information into public pages or shared caches.

## Private cache convention

Use `["private-api", ...]` as the mandatory prefix for **all** future authenticated TanStack Query query and mutation keys. Use per-identity key scope and only enable private queries for the verified matching identity. `clearPrivateCache` cancels private queries, removes their cache entries and removes private mutation records; it preserves public query cache and the separate session query. Cleanup occurs on logout, explicit session refresh and loss of verified identity. Do not persist private query data or use unauthenticated caches for it. Mutations already sent cannot be undone by cache removal; Backend is authoritative. Future features must also handle protected-API 401/403, stale callbacks and account switching; this phase does not implement a generic protected BFF or mutation cancellation.

## Verification

Run `npm run format`, `npm run check`, the new targeted tests, then `npm run verify`. Playwright uses the existing local HTTPS Backend fixture on 3101 and Next on 3100; no database writes. Existing Admin keyboard regression waits for the authorized content to mount before Tab. Manual checks with the real Backend: Customer and Admin logout, repeat logout, network interruption, cross-tab logout, back navigation, expiry while an Admin/Customer page is open, and verify cookie/Web Storage in DevTools. Verify server guard denies a fresh protected request after logout. Do not expose cookie values in screenshots. Real-browser BFCache behavior and storage-disabled fallback need manual verification.

Maintain React Hook Form `onSubmit={(event) => handleSubmit(submit)(event)}` and block-bodied Vitest lifecycle hooks. Never increase timeouts to hide dangling mock promises.
