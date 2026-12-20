# 6.4.3 — Login

- `/login` uses React Hook Form, the existing login schema and PasswordField with `current-password` autocomplete.
- `/api/auth/login` is a dedicated POST route. It uses the same origin, Fetch Metadata, JSON and 8 KiB limits as registration. No automatic retry, raw error output or query string credentials.
- Successful upstream login returns only `{ "authenticated": true }` to the browser. The JWT is placed in a host-only HttpOnly cookie, SameSite=Lax, Path=/, max age floored to remaining upstream lifetime and capped at 900 seconds. HTTPS uses `__Host-flowershop-session` with Secure; HTTP loopback only uses `flowershop-session-dev`. No Domain, localStorage, sessionStorage or client-readable token.
- Configure `AUTH_APP_ORIGIN` to the exact canonical HTTPS public origin for deployment. Default loopback supports local tests. Never expose the development HTTP exception on public hosting. Ensure reverse proxy, body/time limits, HTTPS and backend rate limiting are reviewed before deployment.
- Cookie issuance is deliberately advanced from 6.4.4. Token shape is not signature verification. No cookie reader, JWT role trust, protected BFF, route guard or logout exists yet. Existing admin placeholders remain non-sensitive. Failed login does not overwrite an existing cookie. Session reading, validation, expiry, protected endpoint authorization and logout are future steps; no claim of production-ready authentication.
- Login success removes credential inputs and shows confirmation. Header remains guest UI until session integration. No automatic role-based redirect yet.

## Verification

Run `npm run format`, `npm run check`, then `npm run test -- tests/unit/session-cookie.test.js tests/integration/login-bff.test.js tests/integration/login-client.test.js tests/components/login-form.test.jsx` and `npm run verify`. E2E success is mocked; real BFF rejection tests do not contact backend. For manual live login use local development backend and an existing test account, `NODE_USE_SYSTEM_CA=1`, and `BACKEND_API_URL=https://localhost:7221`. Inspect Network response status/body and Application > Cookies for HttpOnly, SameSite, max age and correct cookie name. Do not share cookie values or credentials. Check invalid credentials return 401 without Set-Cookie. Clear test cookies through DevTools after testing until logout is implemented. No production database.

Since 6.14 the sign-in link of a product page carries `next=/products/{slug}`. `loginReturnTo` accepts protected pages and product pages only.

After a sign-in that carries a valid `next` address the browser continues there by itself.
