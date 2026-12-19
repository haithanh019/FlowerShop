# SEO, static pages and storefront audit — 6.5.10

## Public origin

`AUTH_APP_ORIGIN` is the only source of absolute URLs (canonical links, `robots.txt`, `sitemap.xml`). When it is missing or not an exact origin, canonical links are omitted and the sitemap is empty; a host is never guessed from the request. Static pages are prerendered, so set the variable for `npm run build` as well as `npm run start`.

## Metadata

| Page                                            | Indexing                                                              |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| `/`, `/categories`, `/support`, `/policies`     | Indexed, canonical URL                                                |
| `/products`, `/categories/[slug]`               | Indexed; each `page` is its own canonical URL                         |
| `/products` with search, filter or sort         | `noindex, follow`                                                     |
| `/products/[slug]`                              | Indexed; title, description and Schema.org `Product` from the Backend |
| Login, register, account, cart, checkout, admin | `noindex`; private areas are also disallowed in `robots.txt`          |

Indexing rules are not access control. Product images are not part of the metadata yet.

## Server lookup of a slug

`catalog-server.js` reads one product or category by slug during rendering, shared between metadata and page:

- found: the page is rendered with its content and the browser reuses that data instead of requesting it again;
- confirmed missing: HTTP 404 with the storefront not-found page;
- no answer within 3 seconds, or an error: the page still renders and the browser loads the data with its usual loading, error and retry states.

## Sitemap

The sitemap lists the static pages and every category and product. It reads the Backend one page at a time and caches the result for one hour. If the Backend fails, the sitemap request fails too, so a crawler retries instead of reading a partial list.

## Static pages

`/support` and `/policies` describe only what the website does today. Contact details and the delivery and return policies are not published until the shop owner supplies them. Update the "Đặt hàng" section of `/support` when checkout ships (6.8).

## Storefront audit

Fixed in this step:

- Unknown slugs returned HTTP 200; they now return 404.
- Category slugs longer than 250 characters and slugs with control characters reached the query builder, which rejects them.
- Slugs with non-ASCII characters were looked up in percent-encoded form.

Known limits: search is accent-sensitive (Backend collation), product cards have no photo (the list DTO has no image URL), and the header search box is not pre-filled on the result page.
