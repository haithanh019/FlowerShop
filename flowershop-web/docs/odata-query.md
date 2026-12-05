# OData Query Builder — 6.2.5

FE baseline: develop-FE `3fc48ed5ec560811168a4f1bd34d882384d410`.
Backend sources reviewed: `ReadOnlyODataQueryAttribute.cs`, `EdmModelFactory.cs`, the three OData controllers and their DTOs on develop-BE.

## Usage

```js
import { buildODataPageQuery, buildODataQuery } from "@/lib/odata/odata-query";
import { requestPublicApi } from "@/lib/api/public-client";

const query = buildODataPageQuery("products.list", {
  page: 2,
  pageSize: 12,
  filters: [
    { field: "Name", operator: "contains", value: "O'Brien" },
    { field: "Price", operator: "le", value: "500000" },
    { field: "IsInStock", operator: "eq", value: true },
  ],
  orderBy: [{ field: "Price", direction: "asc" }, { field: "Id" }],
});
const { data } = await requestPublicApi("products.list", { query });
```

Use `buildODataQuery` for explicit `top` (0–100), `skip` (0–10000), `count` (boolean), `select` and filters. Empty options emit no query options. `buildODataPageQuery` uses one-based page numbers, 1–20 page size, `count: true` by default and `skip = (page - 1) * pageSize`. It rejects explicit `top`/`skip` and offsets above 10000. A raw top over 20 can produce a partial page and `@odata.nextLink`; do not assume all requested rows arrive at once. The BFF already validates and rewrites nextLink. A continuation-following client is outside this step.

All fields use exact PascalCase. Query output contains raw values, not pre-encoded URL strings; the transport uses `URLSearchParams` once at each hop. No raw filter string, nested logical expressions, wildcard selection, `$expand`, `$search` or `$apply` in this builder. `join` is one flat `and` (default) or `or` group. At most five predicates and two unique order fields. This is a conservative FE subset, not an exact implementation of the backend 30-node validator. `Id` can be used as a second sort field for deterministic tie-breaking. No automatic sort is injected; the backend has stable ordering enabled.

## Types and limits

- `eq`, `ne` for all scalar fields; `gt`, `ge`, `lt`, `le` for numeric and date-time fields.
- `contains`, `startswith`, `endswith` for strings. Apostrophes doubled; control characters and unpaired surrogates rejected. Maximum 250 UTF-16 code units per string value (FE choice).
- Canonical GUID strings unquoted; booleans require JS boolean; integer values must fit .NET Int32. Decimal values accept canonical non-exponential decimal strings (preferred for exact values) or finite numbers in safe magnitude with a non-exponential representation. JS numbers may already have rounded decimals. The backend still validates .NET decimal range, scale and business rules.
- Dates require UTC ISO date-time with seconds and optional exactly three fractional digits, ending in `Z`. This only defines the input format; it does not infer timezone semantics for existing stored timestamps. Verify the actual EDM DateTimeOffset mapping and backend behavior in live tests.
- `null` allowed for nullable fields with equality/inequality only. String search against nullable properties is subject to backend query semantics.
- Whitelisted selection includes DTO fields; `orderBy` uses each controller's narrower whitelist. Public products do not expose `StockQuantity` or `IsActive`.
- Encoded query length limited by existing transport to 4096 characters. All generated options are validated against the API registry.

The admin schema only builds query values. Use server transport with a server-provided token in future admin services. The current public BFF still exposes seven GET actions, and does not expose AdminProducts. The builder is not a security boundary: callers can bypass it with direct query strings; backend validation, authorization and rate limiting remain authoritative. Existing BFF query-name checks do not parse raw OData expressions. No new BFF access is enabled.

## Verification

```powershell
npm run format
npm run check
npm run test -- tests/unit/odata-query.test.js tests/integration/odata-query-flow.test.js
npm run verify
```

32 unit tests and 4 mocked integration tests. No new E2E tests or packages. Run a real public OData query through the BFF against the running HTTPS Backend. Verify the HTTP status and result shape (`value`, optional `@odata.count`); empty data is valid. Actual query translation, date support, nextLink behavior and performance require backend runtime verification. Do not disable TLS certificate validation.
