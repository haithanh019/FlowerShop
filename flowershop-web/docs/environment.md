# Environment configuration — 6.2.2

## Server-only configuration

`BACKEND_API_URL` is the ASP.NET Core origin, not a base API path. It is required when
`getServerEnv()` is called. Use `https://localhost:7221` with the existing local backend
HTTPS profile. Do not append `/api` or `/odata/v1`; the endpoint registry already includes
those segments. No default URL is supplied by the validator.

Next.js loads `.env*` files from the project root, not `src`. Copy `.env.example` to
`.env.local` only when the latter does not exist. Deployment environments must provide
`BACKEND_API_URL` through their server configuration. Do not set it under `next.config.mjs`
`env` or prefix it with `NEXT_PUBLIC_`. No public environment variables are needed yet.
Public website metadata stays in `src/constants/site.js`.

```js
import { getServerEnv } from "@/lib/config/server-env";

const { backendApiUrl } = getServerEnv();
```

The wrapper imports Next.js's `server-only` marker and reads environment variables on demand.
Do not import it into Client Components or pass the backend origin to the client. Use it from
server-side code (the BFF in 6.2.3). The separate pure validator takes explicit inputs for tests
and does not access `process.env`. No extra package is required for the Next.js marker.

## Origin validation

- Absolute HTTP(S) origin only, optional trailing slash; no credentials, path, query or fragment.
- HTTPS is required except for loopback HTTP (`localhost`, `127.0.0.1`, `[::1]`) in development.
- Output is normalized to `URL.origin` and frozen. Errors do not include the configured URL.
- This checks configuration syntax, not network availability, authorization or TLS trust.
- Trust the backend development certificate for the Node.js process before connecting. Do not
  set `NODE_TLS_REJECT_UNAUTHORIZED=0`. TLS connectivity is checked in a later phase.

## Verification (PowerShell, from flowershop-web)

```powershell
if (-not (Test-Path ".env.local")) {
  Copy-Item ".env.example" ".env.local"
}
node --env-file=.env.local scripts/check-env.mjs
npm run format
npm run test -- tests/unit/env-validation.test.js
npm run verify
```

The standalone checker uses the local file and existing process environment (which takes
precedence), defaulting to development when NODE_ENV is unset. It does not reproduce Next.js's
complete `.env*` load order. Test the production HTTPS rule with the explicit production mode
or the unit tests. The full test suite uses fixture values and does not require a live backend.
The homepage does not consume the server environment yet, so a successful build alone does not
prove that the local server environment is valid. Run the explicit checker as well.
