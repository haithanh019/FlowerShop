# API Error Handling — 6.2.4

Baseline: develop-FE `efc42e850269b811eb28f9224cbfe6acb9699c17`. Backend reference: `FlowerShop.API/ExceptionHandlers/ApiExceptionHandler.cs` and `docs/frontend-integration-guide.md`.

- `fetchJson` and `createBackendClient().request()` retain their raw transport contracts for server-side callers. HTTP failures return `{ status, data, retryAfter }`; transport failures throw `TransportError`.
- `requestPublicApi()` preserves its successful result, but now rejects with `ApiError` for HTTP or transport failures. Invalid endpoint/parameter programmer errors remain ordinary exceptions (now rejected promises). The public BFF allowlist is unchanged.
- For trusted server-side feature services, `unwrapBackendResult(result, { endpointKey })` returns success data or throws a sanitized `ApiError`. Use `createApiErrorFromTransport` for a caught `TransportError`. Do not serialize raw backend results to browsers.
- Error envelope: `{ status, code, fields? }`. HTTP response status is authoritative. Only exact documented business codes for their associated status are retained. Unknown errors use `BACKEND_REQUEST_FAILED`; 5xx details are stripped and upstream 5xx remains BFF 502. An OData error object at HTTP 400 maps to `ODATA_QUERY_INVALID`. No raw `detail`, `title`, `message`, `errors`, `traceId`, or stack is forwarded. Safe field names are case-insensitive flat DTO/query fields, including `$.Field`; unknown/nested keys fall back to general validation feedback. Raw validation messages are intentionally not forwarded. Field messages are generic Vietnamese text, not a full validation-code catalogue.
- `ApiError`: `status` (number or null), `code`, `kind` (`http` or `transport`), `message`, `fieldErrors` (immutable object field -> safe localized string), `retryAfter` (seconds or null). Only numeric Retry-After on 429 is interpreted, as in existing transport. Unknown/mismatched error codes fall back to the HTTP status message. HTTP 401 on `auth.login` is mapped separately when using the server helper with its endpoint key. Auth session changes and redirects are deferred to Phase 6.4.
- No automatic retries. In particular, ambiguous checkout failures require recovery using the same request ID and payload. Do not use error messages as business state. Use status and code. Cancellation is distinct from timeout and network errors.

Run `npm run format`, `npm run check`, `npm run test -- tests/unit/api-error.test.js tests/integration/api-error-flow.test.js`, then `npm run verify`.

No backend changes or new dependencies. Tests use mocked fetch; real backend connectivity remains a separate smoke check.
