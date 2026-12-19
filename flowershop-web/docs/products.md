# Product Service & OData Mapping — 6.5.3

## Backend contract

Reviewed on develop-BE `e918748`: `ProductsController.cs`, `ProductODataDto.cs`, `ProductRatingMapper.cs`, `ProductRatingReadRepository.cs`, `ReadOnlyODataQueryAttribute.cs`.

- `products.list`: `GET /odata/v1/Products` (active products only)
- `products.detail`: `GET /odata/v1/Products({key})` (404 for missing or inactive products)
- DTO fields: `Id`, `Name`, `Slug`, `Description`, `Price`, `CategoryId`, `IsInStock`, `CreatedAt`, `AverageRating`, `ReviewCount`
- `IsInStock` is computed from `StockQuantity > 0`; the public DTO never contains `StockQuantity` or `IsActive`.
- `AverageRating` is the SQL-rounded (2 decimals) average of published reviews, `null` when `ReviewCount` is 0.
- Page size 20, `$top` ≤ 100, `$skip` ≤ 10000, at most two sort expressions.
- Allowed sort fields: `Id`, `Name`, `Slug`, `Price`, `CreatedAt`, `CategoryId`, `AverageRating`, `ReviewCount`.
- Both endpoints are already allowlisted by the public BFF. No BFF or Backend change is needed.

Product images (`products.images`) and reviews (`products.reviews`, `products.reviewSummary`) are separate REST endpoints and belong to 6.5.8 and 6.5.9.

## Frontend data contract

`product-service.js` maps the PascalCase DTO into an immutable camelCase model:

- `id`, `name`, `slug`, `description`, `price`, `categoryId`, `isInStock`, `createdAt`, `averageRating`, `reviewCount`
- collections become `items` and `totalCount`
- malformed GUIDs, blank names/slugs, non-positive or non-numeric prices, invalid dates, ratings outside 1–5 and an average/count mismatch are rejected, so invalid data is never cached

`price` stays the JSON number returned by the Backend (decimal(18,2)). It is for display with `formatCurrency` only; the Backend remains the authority for cart and checkout totals.

The shared guards and the collection mapper live in `src/lib/odata/odata-dto.js` and are reused by `category-service.js` (behaviour unchanged).

## Query options

`getProductsQueryOptions(options)` builds a page query with `$count=true` and every DTO field in `$select`:

| Option       | OData mapping                    | Notes                                                                    |
| ------------ | -------------------------------- | ------------------------------------------------------------------------ |
| `page`       | `$skip = (page - 1) * pageSize`  | 1–501                                                                    |
| `pageSize`   | `$top`                           | 1–20                                                                     |
| `sort`       | `$orderby`, `Id asc` tie-breaker | `newest` (default), `price-asc`, `price-desc`, `name-asc`, `rating-desc` |
| `categoryId` | `CategoryId eq <guid>`           | canonical GUID                                                           |
| `search`     | `contains(Name,'<term>')`        | trimmed; blank is ignored; ≤ 250 chars                                   |
| `minPrice`   | `Price ge <decimal>`             | decimal string or finite number                                          |
| `maxPrice`   | `Price le <decimal>`             | must not be below `minPrice`                                             |
| `inStock`    | `IsInStock eq true`              | `false` means no stock filter                                            |

Predicates are joined with `and` (five at most, matching the shared builder limit). Unknown options and unsupported sorts throw `TypeError` before any request. `getProductBySlugQueryOptions(slug)` resolves the slug with `Slug eq '<value>'`, `$top=1`, then loads `products.detail` by the returned GUID, mirroring the category flow. An unknown slug resolves to `null`.

`use-products.js` exposes `useProducts(options)` and `useProductBySlug(slug)` for 6.5.4–6.5.7. No UI is added in this step; the category detail placeholder stays until the product grid (6.5.4).

## Verification

```powershell
npm run format
npm run check
npm run test -- tests/unit/product-service.test.js tests/integration/product-service.test.js tests/unit/category-service.test.js tests/integration/category-service.test.js tests/components/category-components.test.jsx
npm run build
npm run verify
```

The offline tests mock the Backend behind the real public BFF handler. Query translation of `contains`, `IsInStock` (computed) and `AverageRating` ordering on SQL Server still needs `npm run test:live` against the local HTTPS Backend.
