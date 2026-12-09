# 6.4.2 — Registration

Registration uses React Hook Form, the existing strict Zod schema, FormField and native password controls. `POST /api/auth/register` is a dedicated same-origin BFF route, separate from the public read-only BFF. The native form uses POST even before hydration (non-JSON form submissions are rejected). The browser receives only `{ registered: true }` on 201; no JWT, cookie or user details. It then offers a link to `/login` (still a placeholder until 6.4.3). No automatic retry or account creation on page load.

## Local configuration and security

- Start the frontend on `http://localhost:3000` or `http://127.0.0.1:3000` and the backend on its configured HTTPS origin. Playwright uses `http://127.0.0.1:3100`.
- `AUTH_APP_ORIGIN` is optional for local loopback; leave it unset for the default test suite. For any non-loopback deployment, configure a canonical exact HTTPS origin without trailing slash (e.g. `https://shop.example.com`) on the server only. Forwarded host/proto headers are not trusted. Do not disable TLS verification. LAN access to the form does not enable LAN registration by default.
- POST requires a matching Origin, same-origin Fetch Metadata if supplied, JSON content type, no query, at most 8192 actual UTF-8 bytes and the strict registration DTO. Missing Origin is rejected. This is a browser CSRF mitigation, not authentication or bot prevention. Backend rate limiting stays authoritative; BFF shared-IP impact, reverse proxy body/time limits and distributed abuse controls require deployment review.
- Response is no-store, with a safe error code and allowlisted field names. The frontend does not log passwords, put them in URL parameters, persist them or use Query mutation cache. Timeout/network failures may mean account creation succeeded; check before manually retrying. No real accounts are created by the offline tests.

## Verify

Run `npm run format`, `npm run check`, `npm run test -- tests/integration/registration-bff.test.js tests/integration/registration-client.test.js tests/components/register-form.test.jsx`, and `npm run verify`. Browser registration success/failure is mocked, while the real BFF rejection paths are tested without backend access. For manual end-to-end registration use only a local development DB, unique disposable email and a sample password. Trust the ASP.NET development certificate (`dotnet dev-certs https --trust`, Node 24.6+ with `NODE_USE_SYSTEM_CA=1`). Check 201, duplicate 409 and absence of cookies/tokens in response; never use production or a real password. Login and session security remain deferred.
