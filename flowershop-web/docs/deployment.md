# Deployment — 6.14

Prepared and tried locally. Nothing has been deployed; the hosting provider, the domain and the certificates are not chosen yet. The Backend has its own guide: `../docs/backend-deployment-readiness.md`.

## Structure

```text
Browser ── HTTPS ── reverse proxy ── Next.js (next start) ── HTTPS ── ASP.NET Core API ── SQL Server
```

The browser only talks to the web origin. Next.js calls the API from the server, so the API needs no CORS origin for this site.

## Configuration

| Variable                | Build | Run | Value                                                      |
| ----------------------- | ----- | --- | ---------------------------------------------------------- |
| `BACKEND_API_URL`       | no    | yes | HTTPS origin of the API, for example `https://api.example` |
| `AUTH_APP_ORIGIN`       | yes   | yes | Exact public HTTPS origin, without a trailing slash        |
| `FLOWERSHOP_UI_PREVIEW` | never | no  | Test previews only                                         |

- Without `AUTH_APP_ORIGIN` every sign-in, order and change is refused on a public host, and no canonical address is published.
- The build downloads the Playfair Display font from Google once. Visitors never contact Google.
- None of these values is secret. JWT keys, connection strings and Cloudinary keys belong to the API only.

## Release

Node.js 24. From `flowershop-web`, with the variables set:

```sh
npm ci
NODE_ENV=production node scripts/check-env.mjs
npm run verify
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

`npm run verify` uses local test values, therefore the build for the release is made after it. To roll back, start the previous build again; the web application stores no data of its own.

## Reverse proxy

- Terminate TLS, redirect HTTP to HTTPS and send `Strict-Transport-Security`.
- Allow request bodies of at least 6 MB and at least 70 seconds per request under `/api/private/`, otherwise product images cannot be uploaded.
- Do not buffer `/api/chat-events`, and keep it open for at least 60 seconds of silence (nginx: `proxy_buffering off`).
- Never cache `/api/` or pages; only `/_next/static/` may be cached for long. Do not log cookies.

## Before opening to customers

1. **Sign-in limits (Backend).** The API limits sign-ins, registrations and account mails for each customer address. The web application passes on the last entry of `X-Forwarded-For`, so the reverse proxy must add the visitor's address there (nginx: `$proxy_add_x_forwarded_for`) and Next.js must be reachable only through it. List the web server in `Proxy__TrustedAddresses` of the API; addresses named by anyone else are ignored. With a CDN in front of the proxy, let the proxy restore the visitor's address first.
2. **Policies.** Contact details and the delivery, return and privacy texts need final content.
3. **API certificate.** Node.js must trust it. Never disable certificate checks.

## Smoke test

1. `/`, `/products` and one product show data; `/robots.txt` and `/sitemap.xml` contain the public origin.
2. Sign in, reload, sign out. The cookie is named `__Host-flowershop-session` and is `Secure` and `HttpOnly`.
3. Place one small order with a test account, then cancel it. Its stock returns.
4. As an administrator open each section and upload one image.
5. `/admin` asks visitors to sign in and refuses customers.
