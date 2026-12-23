# Product Service, List, Search, Filters, Detail & Gallery — 6.5.3–6.5.8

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

Product images (`products.images`) and reviews (`products.reviews`, `products.reviewSummary`) are separate REST endpoints; see 6.5.8 and 6.5.9 below.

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
- `ProductGrid` owns the loading, error (explicit retry), empty and success states. It receives the URL `criteria` and `basePath`, plus an optional fixed `categoryId` and `headingLevel`.
- `/products` lists the newest products; `/categories/[slug]` lists only products of that category.
- Columns: 2 below 768px, 3 from 768px, 4 from 1024px.

Deliberate limits until their own steps:

- The list DTO has no image field, so `ProductPhoto` reads `products.images` for a card shortly before it is seen: at most three requests at a time, cached for five minutes and shared with the product page. The decorative artwork shows meanwhile and when there is no usable image.

## Product search (6.5.5)

- The header form submits `GET /products?q=<keyword>`, so a search can be shared, reloaded and used without JavaScript routing.
- `normalizeSearchTerm` trims, normalizes to NFC, limits to 250 characters and replaces control characters and lone surrogates, so any URL yields a keyword the OData builder accepts. Repeated `q` parameters and blank keywords show the full list.
- The keyword is matched against the product name only, with `contains(Name,'<keyword>')`. Case and accent sensitivity follow the SQL Server collation and are not changed on the client.
- No match shows "Không tìm thấy sản phẩm phù hợp" and a link back to all products.
- The header input is not pre-filled on the result page; the page shows the keyword instead.

## Filter, sort and pagination (6.5.6)

The URL is the only state, so results can be shared, reloaded and reached with back/forward. `product-params.js` owns both directions:

- `parseProductParams` keeps only valid values and silently drops the rest, so a malformed link still renders a list.
- `buildProductsHref` omits defaults. Applying filters keeps `q` and returns to page 1.

| URL parameter          | Values                                                   |
| ---------------------- | -------------------------------------------------------- |
| `q`                    | keyword (6.5.5)                                          |
| `categoryId`           | category GUID                                            |
| `minPrice`, `maxPrice` | whole VND, up to 12 digits; an inverted range is ignored |
| `inStock`              | `true`                                                   |
| `sort`                 | `price-asc`, `price-desc`, `name-asc`, `rating-desc`     |
| `page`                 | 2–501                                                    |

- `ProductFilters` stands above the products: categories, price ranges and stock are links that apply with one tap and are taken back with a second one. A price range of one's own is validated with React Hook Form and Zod. On phones the filters fold behind "Bộ lọc", which shows how many are active, beside the order.
- The chips come from the first 20 categories (one Backend page). A category without products is left out, here, on the home page and on `/categories`; "Danh mục khác" leads there when there are more.
- Nothing found: other well rated products are suggested, and "Bỏ bộ lọc" keeps the keyword.
- `/categories/[slug]` supports `page` only.
- A page beyond the end offers a link back to the first page.

## Product detail (6.5.7)

- `/products/[slug]` shows name, price, rating, stock, category and description through `useProductBySlug`. Line breaks in the description are kept.
- The whole product card is one link to this page.
- The category name comes from `categories.detail`. It is secondary: if it fails, the product still renders without the category line.
- An unknown or inactive product shows "Không tìm thấy sản phẩm" with HTTP 404. So does a slug that cannot exist (malformed, longer than 250 characters, control characters).
- Add to Cart is described in [cart.md](cart.md). Since 6.5.10 the server looks the product up first; see below.

## Image gallery (6.5.8)

- On phones the page starts with the picture: the header and the navigation bar are hidden (`data-product-page`, `data-buy-bar="alone"` in `globals.css`), the way back and the cart lie on the picture, and the buy bar stands at the bottom.
- Delivery fee, payment and "Hỏi tiệm về sản phẩm này" stand next to the picture. The fees in `constants/shipping.js` are compared with the Backend settings by a test.
- `ProductGallery` reads `products.images` (`GET /api/products/{productId}/images`), shows the primary image first and the others in the Backend order. The pictures are one row that the browser scrolls: phones swipe and show "1/3", wider screens have thumbnails on the left when there are at least two images.
- `product-image-service.js` accepts HTTPS URLs only.
- `FadeImage` loads product images straight from their host, so Next.js is not an image proxy and no host allowlist is needed. Cloudinary and Unsplash are asked for the width that is shown (`sizes`, `utils/image-size.js`) in the best format; any other host, or one that refuses, sends the stored file. The enlarged view always uses the stored file.
- No images, or a file that fails to load, shows the decorative artwork. A failed request adds a message and an explicit retry. The product information stays usable in every case.

## Public reviews and rating summary (6.5.9)

- `src/features/reviews` reads `products.reviewSummary` (average, total, five star counts) and `products.reviews` (10 per page, optional `rating`). Both return published reviews only.
- Each star row filters the list; pressing it again shows every review. A new filter returns to page 1. The filter and page are component state, not URL parameters.
- The Backend never exposes the reviewer (`reviewerLabel` is always `Customer`), so every review is shown as "Khách hàng".
- A product without reviews shows one line and sends no review request.
- The summary and the list fail and retry independently; neither blocks the product information. Writing a review requires a customer account and a delivered order, and is a later step.

SEO, sitemap and the server lookup of products and categories are described in [seo.md](seo.md).

## Verification

```powershell
npm run format
npm run check
npm run test -- tests/unit/product-service.test.js tests/integration/product-service.test.js tests/unit/category-service.test.js tests/integration/category-service.test.js tests/components/category-components.test.jsx tests/components/product-components.test.jsx tests/unit/product-params.test.js tests/components/product-filters.test.jsx tests/components/product-detail.test.jsx tests/components/product-gallery.test.jsx tests/components/product-reviews.test.jsx
npm run build
npm run verify
```

The offline tests mock the Backend behind the real public BFF handler. On 19/12/2026 `npm run test:live` (8 tests) and a separate read-only check passed against the local Backend with 23 products: real pagination, name search, stock, category and price filters, every sort, and all five filters combined. Name search ignores case but not accents: "HỒNG" matches "Hồng", "Hong" does not. Matching unaccented input needs a Backend change.
