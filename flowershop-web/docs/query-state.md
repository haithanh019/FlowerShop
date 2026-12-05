# Query Provider & State Management — 6.2.6

For the runtime package, run `npm install -E @tanstack/react-query@5` in flowershop-web. Keep the generated package-lock.json.

The root layout remains a Server Component and preserves its metadata. QueryProvider is a Client Component. Each server initialization gets an isolated QueryClient; a single browser QueryClient survives renders and navigation. No SSR prefetch or hydration is introduced: publicQueryOptions uses a relative BFF URL and is for browser fetching only. Do not invoke its queryFn on the server in production. Node integration tests use mocked fetch.

Read queries use a 30-second stale time and five-minute inactive GC. Refetch on focus is off; stale queries may refetch on reconnect or mount. Automatic retry and retry on mount for failed queries are disabled. Mutations do not retry and use networkMode always to avoid offline-paused mutation replay. No actual mutations or private queries are exposed in this step.

`publicQueryOptions(key, { params, query })` returns a canonical key and a queryFn that unwraps the public API result's data, passes AbortSignal and propagates ApiError. The query key contains the endpoint name and canonical relative BFF path; equivalent wire queries share cache. Inputs are snapshotted. Never put secrets or tokens into query parameters or query keys. Use structured OData builders before creating query options.

```js
const query = buildODataPageQuery("products.list", { page: 1, pageSize: 12 });
const result = usePublicQuery("products.list", { query });
```

Call hooks only within client components. Avoid SSR prefetch using this browser-only function. For missing dynamic identifiers, render the query-consuming component only after the identifier is valid.

After a confirmed mutation in a future feature, invalidate each affected public endpoint family with `invalidatePublicEndpoint(queryClient, "products.list")`. This marks matching queries stale and refetches active queries by default. Explicitly invalidate other affected families as appropriate. No automatic mutation invalidation or optimistic stock/checkout updates are implemented yet.

Private cache scope, session changes and cache clearing are deferred to authentication. Do not store private data using the public query namespace.

Run `npm run format`, `npm run check`, targeted tests, and `npm run verify`. Tests use mocks; no SQL Server or backend is needed. Check dependency advisories with `npm audit` and do not force upgrades.
