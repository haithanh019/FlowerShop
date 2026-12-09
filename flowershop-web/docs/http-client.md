# 6.2.3 — HTTP Client & BFF Foundation

Baseline: develop-FE, d3054e0672a5a08ba24c395829c36828431492ea.

## Scope

- `request-path.js`: uses the existing API registry and GUID validation. Query names are checked against the manifest, duplicate names rejected, values encoded with URLSearchParams. Maximum encoded query length: 4096 characters. Semantic OData validation and expression building remain in 6.2.5 and the backend.
- `fetch-json.js`: shared Fetch transport, 10-second timeout, optional abort signal, no retry, no redirect, no cache. Success JSON is parsed; 204 yields null. HTTP failures return `{ status, data, retryAfter }`; transport/protocol failures throw TransportError with a stable code. Retry-After delta-seconds only at this stage. Non-JSON/malformed error bodies are represented as null.
- `backend-transport.js`: constructs URLs from the validated backend origin plus registered paths, determines HTTP method and JSON/multipart body from registry metadata, requires an explicitly supplied server token for protected calls, and checks successful status against the contract. It does not issue or validate tokens or DTO field values.
- `server-client.js`: server-only adapter; obtains the backend origin from getServerEnv. Use this adapter in server code; the factory is injectable for tests.
- `public-client.js`: browser-side GET calls to same-origin BFF paths, credentials omitted.
- `public-bff.js` and `src/app/api/bff/[...segments]/route.js`: only the seven public GET endpoints (products.list/detail/images/reviews/reviewSummary, categories.list/detail). Client cookies and Authorization headers are never forwarded. No generic upstream URL, auth, customer or admin proxy. Mutations are not enabled. Server-side auth/session/CSRF work is deferred to Phase 6.4.

## Usage

Server component/service (server only):

```js
import { getBackendClient } from "@/lib/api/server-client";

const result = await getBackendClient().request("products.list", { query: { $top: 1 } });
```

Browser client:

```js
import { requestPublicApi } from "@/lib/api/public-client";

const result = await requestPublicApi("products.list", { query: { $top: 1 } });
```

Both return a transport result rather than a business DTO directly. Check the status before using data. Error normalization is deferred to 6.2.4.

## Public route examples

- GET `/api/bff/products.list?%24top=1`
- GET `/api/bff/categories.list`
- GET `/api/bff/products.detail/8a4aa123-9912-4393-b07c-5fd7de454baa`
- GET `/api/bff/products.images/8a4aa123-9912-4393-b07c-5fd7de454baa`

The path format is endpoint key followed by GUIDs in registry placeholder order. It is not a transparent URL proxy. Public BFF returns JSON with Cache-Control: no-store. OData @odata.context is omitted; validated @odata.nextLink is rewritten as a relative BFF path. Invalid origin, path, or unsupported continuation query fails closed (502). Pagination behavior with a live backend is still to be verified.

| Condition                            | BFF status                             |
| ------------------------------------ | -------------------------------------- |
| Unknown/non-enabled endpoint         | 404                                    |
| Invalid GUID or query                | 400                                    |
| Non-GET mutation                     | 405                                    |
| Backend 4xx                          | Same status, safe temporary error code |
| Backend 5xx/network/protocol failure | 502                                    |
| Timeout                              | 504                                    |
| Invalid environment                  | 503                                    |

The BFF does not return raw backend error bodies, cookies, or redirect headers. Full mapping of backend errors and Retry-After forms is part of 6.2.4. No rate-limit bypass or automatic retry. BFF proxy IP/rate-limit implications must be reviewed before public deployment and auth integration. Do not disable TLS validation.

## Verification

Run from flowershop-web:

```powershell
npm run format
npm run check
npm run test -- tests/unit/http-client.test.js tests/integration/public-bff.test.js
npm run verify
```

New tests: 22 unit + 17 integration + 2 E2E. No backend or database required for these tests. For live smoke testing, start ASP.NET HTTPS profile and set `NODE_USE_SYSTEM_CA=1` in the PowerShell session before starting Next.js (Node.js 24.6+ supports the system CA store; certificate must already be trusted). See backend health endpoint and then `/api/bff/products.list?%24top=1`. Never set NODE_TLS_REJECT_UNAUTHORIZED=0. No backend secrets or tokens are required for public smoke tests.
