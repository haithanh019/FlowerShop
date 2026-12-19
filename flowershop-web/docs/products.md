# Product Service, Card, Grid & Search — 6.5.3–6.5.5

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

`use-products.js` exposes `useProducts(options)` and `useProductBySlug(slug)` for 6.5.4–6.5.7.

## Product card and grid (6.5.4)

- `ProductCard` shows name, price (`formatCurrency`), rating or "Chưa có đánh giá", and stock state.
- `ProductGrid` owns the loading, error (explicit retry), empty and success states. It accepts an optional `categoryId` and `headingLevel`.
- `/products` lists the newest products; `/categories/[slug]` lists only products of that category.
- Columns: 2 below 768px, 3 from 768px, 4 from 1024px.

Deliberate limits until their own steps:

- Only the first page (20 products) is shown, with a "Hiển thị x trên y sản phẩm" count. Page controls, filter and sort belong to 6.5.6.
- Cards do not link to `/products/[slug]` because that route does not exist before 6.5.7.
- The image slot is decorative. The list DTO has no image field, and `products.images` would need one request per card; real images belong to 6.5.8.

## Product search (6.5.5)

- The header form submits `GET /products?q=<keyword>`, so a search can be shared, reloaded and used without JavaScript routing.
- `normalizeSearchTerm` trims, normalizes to NFC, limits to 250 characters and replaces control characters and lone surrogates, so any URL yields a keyword the OData builder accepts. Repeated `q` parameters and blank keywords show the full list.
- The keyword is matched against the product name only, with `contains(Name,'<keyword>')`. Case and accent sensitivity follow the SQL Server collation and are not changed on the client.
- No match shows "Không tìm thấy sản phẩm phù hợp" and a link back to all products.
- The header input is not pre-filled on the result page; the page shows the keyword instead.

## Verification

```powershell
npm run format
npm run check
npm run test -- tests/unit/product-service.test.js tests/integration/product-service.test.js tests/unit/category-service.test.js tests/integration/category-service.test.js tests/components/category-components.test.jsx tests/components/product-components.test.jsx
npm run build
npm run verify
```

The offline tests mock the Backend behind the real public BFF handler. Query translation of `contains`, `IsInStock` (computed) and `AverageRating` ordering on SQL Server still needs `npm run test:live` against the local HTTPS Backend.
