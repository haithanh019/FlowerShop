# Review API contract — 5.11.9

Source baseline: `8aaca7880cdebaabf4d48304c0a13ff9e168d0cc` (develop).
REST uses camelCase JSON; OData properties use the EDM names (PascalCase).
Customer and Admin requests require `Authorization: Bearer <access_token>`.
All nine REST actions use NoStore. The actor ID comes from JWT `sub`, and the service checks the active account and role again. Public reads are anonymous.

## Endpoints

| Method | Route | Role | Success | Query |
|---|---|---|---|---|
| GET | /api/products/{productId}/reviews | Public | 200 | rating?, page=1, pageSize=10 |
| GET | /api/products/{productId}/reviews/summary | Public | 200 | — |
| GET | /api/reviews/me | Customer | 200 | status?, page=1, pageSize=10 |
| GET | /api/reviews/eligible-items | Customer | 200 | page=1, pageSize=10 |
| POST | /api/reviews | Customer | 201 | — |
| PUT | /api/reviews/{reviewId} | Customer | 200 | — |
| DELETE | /api/reviews/{reviewId} | Customer | 204 | — |
| GET | /api/admin/reviews | Admin | 200 | productId?, userId?, status?, rating?, page=1, pageSize=10 |
| PATCH | /api/admin/reviews/{reviewId}/status | Admin | 200 | — |

Page size 1–50. Page >= 1; offset must fit Int32. Filters are applied before count/page. Reviews sort by CreatedAt DESC, Id DESC; eligible items by Order.CreatedAt DESC, OrderItem.Id DESC. Count and page are separate reads, not a snapshot. Page shape: `{items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0}`.

## Write requests

Create (use OrderItemId from eligible-items):
```json
{"orderItemId":"00112233-4455-6677-8899-aabbccddeeff","rating":5,"comment":"Fresh roses"}
```
Update (PUT replaces editable content):
```json
{"rating":4,"comment":null}
```
Rating required, integer 1–5. Comment optional, normalized by Trim, blank becomes null; maximum 2000 UTF-16 code units after trim. Create derives ProductId and UserId on server. Create returns the representation with status 201, no single-review GET Location. Delete is a soft delete (204); repeat returns conflict.

Admin hide:
```json
{"status":1,"moderationReason":"Violates review policy"}
```
Restore:
```json
{"status":0,"moderationReason":null}
```
Status required: Published=0, Hidden=1, Deleted=2. Admin may only transition Published -> Hidden or Hidden -> Published. Hidden requires a nonblank reason <=500 UTF-16 units after trim. Published requires absent/blank reason. The moderator is determined from JWT. Admin cannot alter content or delete. Hidden content edits preserve moderation state. Deleted is terminal and still consumes its OrderItem uniqueness.

## Response contracts

- ReviewDto: reviewId, rating, comment, reviewerLabel (generic `Customer`), createdAtUtc, updatedAtUtc. Public never exposes author ID, order ID or moderation details. Free-text comments may contain user-provided personal data; the frontend must render as text, not raw HTML.
- CustomerReviewDto: reviewId, orderItemId, orderId, orderCode, productId, productName (purchase snapshot), isProductActive, rating, comment, status, moderationReason, createdAtUtc, updatedAtUtc. Includes all owned states by default.
- AdminReviewDto: all CustomerReviewDto properties plus userId, moderatedByUserId, moderatedAtUtc.
- EligibleReviewItemDto: orderItemId, orderId, orderCode, productId, productName (purchase snapshot), quantity, isProductActive. Eligibility is advisory and rechecked under lock on Create.
- ProductReviewSummaryDto: productId, averageRating (nullable decimal), reviewCount, oneStarCount, twoStarCount, threeStarCount, fourStarCount, fiveStarCount. Empty -> null average, zero counts.

Verified purchase requires ownership, Delivered, exactly one valid COD payment (Paid, PaidAt, VND, amount=TotalAmount > 0), consistent order items/subtotal, and no existing review in any state. Create/Update enforce this; Delete checks ownership/link but permits withdrawal after payment anomalies. Restore rechecks purchase. Hidden and Deleted excluded from public list and rating. Inactive products excluded from public reads, but owned history and eligible items may include them.

## Product OData

`GET /odata/v1/Products?$filter=AverageRating ge 4&$orderby=AverageRating desc,ReviewCount desc&$top=10`

`GET /odata/v1/Products({productId})`

AverageRating and ReviewCount share SQL visibility with public reviews and summary. AverageRating rounded to 2 decimals using SQL ROUND; no rating cache in Products. OData server page size 20, MaxTop 100, MaxSkip 10000, max two order-by properties. Follow @odata.nextLink when present. REST pages use totalPages. Separate requests can observe different committed review states.

## Errors

400: Model binding/DTO ValidationProblemDetails (`errors`) or ValidationException ProblemDetails (`detail`). Codes include ORDER_ITEM_ID_REQUIRED, REVIEW_ID_REQUIRED, PRODUCT_ID_REQUIRED, RATING_REQUIRED, RATING_OUT_OF_RANGE, COMMENT_TOO_LONG, REVIEW_STATUS_REQUIRED, REVIEW_STATUS_INVALID, MODERATION_REASON_REQUIRED, MODERATION_REASON_TOO_LONG, MODERATION_REASON_NOT_ALLOWED, PAGE_MUST_BE_POSITIVE, PAGE_SIZE_OUT_OF_RANGE, PAGE_OUT_OF_RANGE. Binding errors may use framework-generated messages.

401: missing/invalid JWT or inactive/missing account (CUSTOMER_ACCESS_REQUIRED / ADMIN_ACCESS_REQUIRED); 403: wrong JWT role. 404: PRODUCT_NOT_FOUND, ORDER_ITEM_NOT_FOUND, REVIEW_NOT_FOUND; foreign ownership is deliberately treated as not found.

409: REVIEW_ALREADY_EXISTS, REVIEW_NOT_EDITABLE, REVIEW_NOT_DELETABLE, INVALID_REVIEW_STATUS_TRANSITION, ORDER_NOT_DELIVERED, ORDER_PAYMENT_STATE_INVALID, INVALID_ORDER_ITEMS, REVIEW_PURCHASE_DATA_INVALID, UNIQUE_CONSTRAINT_VIOLATION or resource-lock conflict. Do not rely on a stable detail string for framework authorization/binding or lock failures. Re-fetch relevant history/summary after changes or conflict; do not automatically retry create as a new purchase.
