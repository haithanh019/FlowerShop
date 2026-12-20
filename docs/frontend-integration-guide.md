# FlowerShop — frontend integration handoff (5.13.5)

Status: reviewed API contract baseline, pending local build/test and discovery-document export. Based on the `develop` source reviewed on 2026-12-01. The companion `backend-api-contract.json` and `backend-api-inventory.md` list all 63 controller actions (57 REST, 6 OData). The JSON is a route inventory, not a complete JSON Schema or OpenAPI spec. No frontend implementation is included in this backend step.

## 1. Environment and transport

- Local HTTPS launch profile: `https://localhost:7221` (confirm the URL printed by the running API; HTTP profile uses port 5293). Keep origin configurable; never hardcode the development URL in a production bundle.
- REST requests use JSON with camelCase property names and numeric enum values; `Authorization: Bearer <accessToken>` for protected routes. Multipart image upload uses `FormData` field `file`, without manually setting the boundary or Content-Type.
- Public read catalog is OData at `/odata/v1`. Its wire format follows EDM property names (PascalCase); it is not the REST camelCase contract. Verify actual discovery document and payload locally. Admin product management mutations are REST even though their returned DTO type is named `AdminProductODataDto`.
- JSON `204 No Content` means no body: don't call `response.json()` for 204. Checkout has both 201 (new order) and 200 (replay). No universal `data` or `success` response wrapper.
- `Guid` values are strings. Keep currency amounts as server-authoritative; JavaScript Number cannot precisely represent all .NET decimal values. For financial calculations, use decimal-aware tooling or integer minor units within safe integer limits. Never recompute checkout totals as the final authority.
- Dates with `Utc` in DTO names are UTC; voucher date inputs require an explicit offset or `Z`. Some other legacy timestamp DTOs use DateTime without a Utc suffix: check actual serialization and confirm timezone semantics rather than assuming every date carries an offset.
- Current backend has no configured CORS policy in Program.cs. Browser requests from a different origin require a deliberate allowlist or a same-origin reverse proxy/BFF. Do not work around browser CORS by disabling security. Production origin configuration is deferred to 5.13.6. An HTTPS development certificate must be trusted for the local environment; do not disable certificate validation.

## 2. Authentication and navigation

1. Register: `POST /api/auth/register` with `fullName`, `email`, `password`, `confirmPassword`. 201 returns user ID, name, email and creation time; it does not log in automatically. Role and active state are server-owned. Name 2–150 characters after trim; password 8–128, confirmation matches.
2. Login: `POST /api/auth/login` with `email`, `password`. 200 returns `accessToken`, `expiresAtUtc`, `tokenType`. Token expires in 15 minutes; no refresh-token or password-reset endpoint in this baseline. On expiry, reauthenticate; do not invent a refresh route.
3. Route guards: `role` is a UI navigation hint from the JWT, never proof of authorization. Server validates JWT signature, lifetime, subject, role and active user. On 401 clear the invalid session and offer login. On 403 retain valid session and show forbidden. Do not treat every 404 as permission to redirect to login.
4. Client logout clears the local session. No server-side logout/revocation endpoint is in this contract. Prefer in-memory token handling for a browser-only prototype or an appropriately secured server-side session/BFF; do not persist bearer tokens in URL parameters, application logs, or unrestricted localStorage. Do not ship JWT signing keys or Cloudinary secrets to the browser.
5. Login/register rate limits are 10/min/IP and 5/10min/IP respectively. Show 429 as rate limited; don't automatically loop login attempts.

## 3. Request model reference

Use JSON property names below, not C# property casing. A dash means no request body. These are field lists and selected constraints, not an exhaustive substitute for DTO validation and business rules.

| DTO | JSON fields / rules |
|---|---|
| LoginDto | email, password |
| RegisterDto | fullName, email, password, confirmPassword |
| UpdateUserProfileDto | fullName (required), phoneNumber (nullable; blank clears) |
| UserAddressUpsertDto | recipientName, recipientPhone, addressLine, ward, district, province, countryCode (2 ASCII letters), postalCode (optional) |
| AddCartItemDto | productId, quantity (positive integer) |
| UpdateCartItemDto | quantity (positive integer) |
| CheckoutRequestDto | checkoutRequestId, shippingAddressId, paymentMethod (1), note (optional, ≤1000), voucherCode (optional), expectedTotalAmount (optional: the total shown to the customer; another total is refused with 409 `CHECKOUT_TOTAL_CHANGED`) |
| CheckoutQuoteRequestDto | voucherCode (optional). Returns subtotal, shippingFee, discountAmount and totalAmount of the current cart; reserves nothing |
| VoucherPreviewRequestDto | voucherCode |
| CreateCategoryDto / UpdateCategoryDto | name (≤150), slug (≤180, lowercase hyphenated ASCII), description (nullable, ≤1000) |
| CreateProductDto | name (≤200), slug (≤250), description (nullable, ≤4000), price (>0), categoryId, stockQuantity (≥0), isActive (default false) |
| UpdateProductDto | name, slug, description, price, categoryId, isActive; stock changes use separate endpoints |
| StockChangeDto | quantity (positive integer) |
| ReorderProductImagesDto | imageIds (array of GUIDs in desired order) |
| UpdateOrderStatusRequestDto | status (required numeric OrderStatus); use cancel route for cancellation |
| CreateReviewDto | orderItemId, rating (1–5), comment (optional) |
| UpdateReviewDto | rating (1–5), comment (optional, omitted/null/blank clears) |
| UpdateReviewStatusDto | status (0 restore/publish or 1 hide), moderationReason (required for hide) |
| CreateVoucherDto | code, description, discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit, perUserLimit, startAt, endAt, isActive |
| UpdateVoucherDto | description, discountType, discountValue, minOrderAmount, maxDiscountAmount, usageLimit, perUserLimit, startAt, endAt; not code/isActive |
| UpdateVoucherStatusDto | isActive (explicit boolean, including false) |

Address default is a separate PATCH, not an arbitrary field in address creation/update. Image upload uses multipart, jpg/jpeg/png/webp, up to 5 MiB file size, matching MIME and file signature; controller request limit 6 MiB including multipart overhead. Server validates ownership and all protected financial/role fields independently of client validation. Voucher terms require explicit time offset, positive discount, percentage ≤100, positive optional limits and valid time range; fixed amount cannot have maxDiscountAmount. Review rating and moderation transitions are server validated.

## 4. REST enums (numeric values)

| Enum | Values |
|---|---|
| OrderStatus | 0 Pending, 1 Confirmed, 2 Preparing, 3 Shipping, 4 Delivered, 5 Cancelled |
| PaymentMethod | 0 Unknown, 1 CashOnDelivery, 2 BankTransfer, 3 VNPay, 4 MoMo; only 1 supported by checkout |
| PaymentStatus | 0 Pending, 1 Processing, 2 Paid, 3 Failed, 4 Cancelled, 5 Refunded, 6 RefundPending |
| DiscountType | 1 Percentage, 2 FixedAmount |
| VoucherAvailabilityStatus | 0 Inactive, 1 Upcoming, 2 Available, 3 Expired, 4 Exhausted (derived) |
| VoucherSortOrder | 0 Newest, 1 Oldest, 2 CodeAscending, 3 CodeDescending |
| ReviewStatus | 0 Published, 1 Hidden, 2 Deleted |
| NotificationType | 0 Unknown (not valid for filter), 1 Order, 2 Payment, 3 Promotion, 4 System |
| NotificationEventKind | 1 OrderPlaced, 2 OrderConfirmed, 3 OrderPreparing, 4 OrderShipping, 5 OrderDelivered, 6 OrderCancelled, 7 CodPaymentCollected |

## 5. Catalog and OData

```http
GET /odata/v1/Products?$filter=Price le 500000&$orderby=Price asc&$top=20&$count=true
GET /odata/v1/Products(8a4aa123-9912-4393-b07c-5fd7de454baa)
GET /odata/v1/Categories
GET /odata/v1/AdminProducts?$orderby=CreatedAt desc
```

Use URLSearchParams / safe encoding for user filter values; escape OData single quotes within string literals. Lists return `value`, optional `@odata.count` when requested and `@odata.nextLink` when present. Follow nextLink only if it resolves to the expected API origin and catalog path; never attach bearer tokens to arbitrary URL origins. Server page size 20; max top 100, max skip 10000, max filter node count 30, max order-by nodes 2. Only filter/orderby/select/top/skip/count are enabled on list actions. No expand. OData list sorting fields are whitelisted:

- Products: Id, Name, Slug, Price, CreatedAt, CategoryId, AverageRating, ReviewCount.
- Categories: Id, Name, Slug, CreatedAt.
- AdminProducts: Id, Name, Slug, Price, StockQuantity, IsActive, CategoryId, CreatedAt, UpdatedAt.

Public Product DTO fields: Id, Name, Slug, Description, Price, CategoryId, IsInStock, CreatedAt, AverageRating, ReviewCount. Rating average can be null and count can be zero. Public catalog has no StockQuantity or IsActive. Product images and reviews use separate REST routes. The OData detail route uses parentheses, not an invented `/api/products/{id}` GET. The latter path exists for admin PUT/DELETE.

## 6. Customer shopping and order flow

- Load catalog → product detail/images/reviews → cart. POST adds quantity, PUT sets item quantity, DELETE removes; use cartItemId rather than productId for PUT/DELETE. Reload cart after 204. Cart subtotal includes available items only. Stock/price at checkout can change.
- Load customer addresses and choose shippingAddressId. Use explicit default selection PATCH when needed. Checkout stores a shipping snapshot; subsequent address changes do not rewrite historical orders.
- Optional voucher preview reads the current cart and checks eligibility; it does not reserve a redemption. Show totals from server and allow checkout to revalidate.
- Generate a new UUID once for each intended checkout attempt. Keep that ID and the exact payload across ambiguous network errors/replay; a changed intent needs a new ID. Never reuse an ID with edited address/note/voucher. Disable duplicate submit in UI but rely on server idempotency. Use `crypto.randomUUID()` on a supported secure context.

```json
{
  "checkoutRequestId": "5e1e7450-645e-4bac-bf53-74c9496dd007",
  "shippingAddressId": "27a73a62-e2cc-431e-8b12-cc54c387b800",
  "paymentMethod": 1,
  "note": "Giao trong giờ hành chính",
  "voucherCode": null
}
```

Checkout returns `orderId`, `orderCode`, `status`, `paymentMethod`, `paymentStatus`, `subtotal`, `shippingFee`, `discountAmount`, `totalAmount`, `items`, `createdAt`, `isReplay`. Both 200 and 201 are successful. On 409 use the returned detail/error to decide if the cart or voucher must be refreshed, not a blind repeat. Never issue a second new-ID checkout just because the original response was lost.

Order history/detail use `/api/orders`; customer cancellation only when Pending (`POST /api/orders/{orderId}/cancel`). Customer order detail, cart, review and notification queries derive ownership from JWT; do not pass userId to select another owner. Reviews: use eligible-items to get actual orderItemId, then create; only delivered qualifying purchases are eligible. Review delete is a soft-delete and cannot free the same item for another review.

## 7. Admin operation flow

- Admin product list/detail: `/odata/v1/AdminProducts`. Create/update/delete product and category via REST. Stock increment/decrement use dedicated routes and positive quantity. Product image public/admin lists differ; use admin list for administration.
- Admin order list filters: status, customerUserId, orderCodeKeyword, page, pageSize. State progression Pending → Confirmed → Preparing → Shipping → Delivered. During Shipping, confirm COD with `POST /api/admin/orders/{orderId}/payments/cod/confirm`; then mark Delivered. Cannot mark Delivered before valid paid COD. Cancel Pending/Confirmed via separate POST cancel action; do not simulate cancellation by editing raw status, stock or counters.
- Voucher admin: create and edit terms separately from activation status. Never send usedCount; server owns it. Voucher codes cannot be changed through update terms. Review moderation allows hide and restore; reason required for hide. Render user text safely, never as raw HTML.

## 8. Notifications

Use `/api/notifications` and `/api/notifications/unread-count` independently; list filters `isRead`, `type`, `page`, `pageSize`. Patch one or all with no body. Single response includes first readAtUtc, all response contains markedCount (affected count, not total). Refresh unread count after mutations. Pagination and count are not atomic snapshots. Target URL `/orders/{orderId}` is a provisional frontend route; validate before navigation. No push/WebSocket, external notification delivery or notification create/delete endpoint. See `docs/notification-api-contract.md` if present locally.

## 9. Error handling and request discipline

| Status | Client handling |
|---|---|
| 400 | Show field validation errors; `errors` dictionary may use PascalCase or parameter paths. Service validation may instead use `detail`. |
| 401 | Missing, invalid, expired or revoked-by-account-state token; reauthenticate if protected. Login 401 means invalid credentials. |
| 403 | Valid identity lacks required role. |
| 404 | Resource missing or not owned; do not reveal the distinction. A routing 404 may have no JSON detail. |
| 405 | Incorrect HTTP method. |
| 409 | Business/uniqueness/lock conflict; inspect stable detail and refresh relevant state. |
| 429 | Respect rate limit; retry only after appropriate wait. |
| 5xx | Generic message, record correlation if available; no stack traces or sensitive data in UI. |

Current global exception handler returns ProblemDetails with `status`, `title`, `detail` for handled business/validation errors. MVC model binding may return ValidationProblemDetails with `errors`. Auth/routing/throttling may be empty or different shapes. There is no universal error envelope. Treat unknown details gracefully. For example `NOTIFICATION_NOT_FOUND`, `ORDER_ALREADY_CANCELLED`, `INSUFFICIENT_STOCK`, `RESOURCE_LOCK_UNAVAILABLE`, `UNIQUE_CONSTRAINT_VIOLATION` are known source codes, not a complete catalog. Network failures are distinct from HTTP errors. Do not blindly retry non-idempotent commands.

## 10. Handoff verification

- Run BackendApiContractTests (3 cases) and the complete backend regression suite. The manifest test verifies REST routes, role attributes, body/query names and declared success metadata; it cannot prove actual response bodies for legacy actions lacking metadata. Existing HTTP integration tests remain required. OData test verifies EDM entity sets, controller shape and read-only limits; runtime routes remain covered by existing HTTP tests.
- Export actual Development OpenAPI and EDM metadata with `scripts/export-backend-api-contract.ps1`. OpenAPI is development-only and may not describe all OData or legacy IActionResult shapes. Review discovery documents alongside the manifest and live test responses. Do not treat a missing generated schema as a missing endpoint.
- Resolve FE routing, deployment origin/CORS, auth storage choice and representative end-to-end UI flows before production acceptance. No frontend code, public deployment or production load test is performed in this step.
