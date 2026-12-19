# Category Service & Pages — 6.5.2

## Backend contract

The category feature uses the accepted Backend OData contract:

- `categories.list`: `GET /odata/v1/Categories`
- `categories.detail`: `GET /odata/v1/Categories({key})`
- DTO fields: `Id`, `Name`, `Slug`, `Description`, `CreatedAt`, `UpdatedAt`
- Read-only OData page size: 20; maximum `$top`: 100; maximum `$skip`: 10000
- Allowed sort fields: `Id`, `Name`, `Slug`, `CreatedAt`; at most two sort expressions
- The public BFF already allowlists both category GET endpoints. No BFF or Backend change is needed.

The listing requests `$count=true`, a page size of 20, and a deterministic `Name asc,Id asc` order. The UI stops at page 501 (the highest page whose `$skip` remains within 10000). The category detail route first resolves its storefront slug with a typed `Slug eq '<value>'` list filter, then requests `categories.detail` using the returned GUID. This keeps public URLs readable while using both accepted Backend endpoints. The shared OData builder escapes string literals and validates the field/operator combination.

## Frontend data contract

`category-service.js` maps the Backend PascalCase DTO into a small immutable camelCase model:

- `id`, `name`, `slug`, `description`, `createdAt`, `updatedAt`
- collection metadata becomes `items` and `totalCount`
- malformed identifiers, required fields, dates, collection envelopes and counts are rejected

Query options use the existing public BFF client and TanStack Query cache. Cache keys include the canonical BFF path and query string, so category pages and slug lookups remain distinct. No bearer token, private endpoint or direct Backend URL is used in the browser.

## Routes

- `/categories`: paginated category listing with loading, empty, safe error and explicit retry states
- `/categories/[slug]`: category information resolved by its unique slug; an unknown or impossible slug returns HTTP 404 (see [seo.md](seo.md))

Since 6.5.4 the category detail page lists its own products through the shared product grid, filtered by `CategoryId`. See [products.md](products.md).

Category cards do not display image placeholders because the Backend category DTO has no image field. No product count, rating, price or category image is invented.

## Verification

```powershell
npm run format
npm run check
npm run test -- tests/unit/category-service.test.js tests/integration/category-service.test.js tests/components/category-components.test.jsx
npm run build
npm run test:e2e -- tests/e2e/categories.spec.js
npm run verify
```

The offline tests mock the public BFF/Backend boundary. The existing opt-in live tests independently exercise real local HTTPS category list and detail endpoints against the local Backend. Keep `npm run test:live` separate from the normal offline release gate and never point it at production.
