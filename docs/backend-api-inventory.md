# FlowerShop API inventory — 5.13.5

Reviewed action inventory: 78 REST + 6 OData = 84. Framework discovery endpoints (OpenAPI and OData metadata/service document) are not counted. The manifest is a handoff baseline, not an OpenAPI document. Success codes are for valid business requests. All paths are relative to the API origin. GUID placeholders must be substituted.

| Method | Path | Role | Body | Success | Response | Query |
|---|---|---|---|---|---|---|
| POST | `/api/auth/login` | Public | LoginDto | 200 | LoginResponseDto | — |
| POST | `/api/auth/register` | Public | RegisterDto | 201 | RegisterResponseDto | — |
| POST | `/api/auth/forgot-password` | Public | ForgotPasswordDto | 204 | — | — |
| POST | `/api/auth/reset-password` | Public | ResetPasswordDto | 204 | — | — |
| POST | `/api/auth/verify-email` | Public | VerifyEmailDto | 204 | — | — |
| GET | `/api/cart` | Customer | — | 200 | CartDto | — |
| POST | `/api/cart/items` | Customer | AddCartItemDto | 204 | — | — |
| PUT | `/api/cart/items/{cartItemId}` | Customer | UpdateCartItemDto | 204 | — | — |
| DELETE | `/api/cart/items/{cartItemId}` | Customer | — | 204 | — | — |
| POST | `/api/orders/checkout` | Customer | CheckoutRequestDto | 200, 201 | CheckoutResultDto | — |
| POST | `/api/orders/checkout/quote` | Customer | CheckoutQuoteRequestDto | 200 | CheckoutQuoteDto | — |
| POST | `/api/orders/{orderId}/payment/link` | Customer | — | 200 | PaymentLinkDto | — |
| POST | `/api/orders/{orderId}/payment/refresh` | Customer | — | 200 | PaymentStateDto | — |
| POST | `/api/payments/payos/webhook` | Public (signed by payOS) | payOS webhook | 204 | — | — |
| GET | `/api/vouchers/available` | Customer | — | 200 | CustomerVoucherPageDto | page, pageSize |
| POST | `/api/vouchers/preview` | Customer | VoucherPreviewRequestDto | 200 | VoucherPreviewResultDto | — |
| GET | `/api/orders` | Customer | — | 200 | OrderHistoryDto | page, pageSize, status |
| GET | `/api/orders/{orderId}` | Customer | — | 200 | OrderDetailDto | — |
| GET | `/api/me/profile` | Customer | — | 200 | UserProfileDto | — |
| PUT | `/api/me/profile` | Customer | UpdateUserProfileDto | 200 | UserProfileDto | — |
| POST | `/api/me/profile/email-verification` | Customer | — | 204 | — | — |
| POST | `/api/products/{id}/stock/increase` | Admin | StockChangeDto | 204 | — | — |
| POST | `/api/products/{id}/stock/decrease` | Admin | StockChangeDto | 204 | — | — |
| GET | `/api/admin/reviews` | Admin | — | 200 | ReviewPageDto&lt;AdminReviewDto&gt; | productId, userId, status, rating, page, pageSize |
| PATCH | `/api/admin/reviews/{reviewId}/status` | Admin | UpdateReviewStatusDto | 200 | AdminReviewDto | — |
| GET | `/api/products/{productId}/reviews` | Public | — | 200 | ReviewPageDto&lt;ReviewDto&gt; | rating, page, pageSize |
| GET | `/api/products/{productId}/reviews/summary` | Public | — | 200 | ProductReviewSummaryDto | — |
| POST | `/api/products` | Admin | CreateProductDto | 201 | AdminProductODataDto | — |
| PUT | `/api/products/{id}` | Admin | UpdateProductDto | 200 | AdminProductODataDto | — |
| DELETE | `/api/products/{id}` | Admin | — | 204 | — | — |
| POST | `/api/categories` | Admin | CreateCategoryDto | 201 | CategoryODataDto | — |
| PUT | `/api/categories/{id}` | Admin | UpdateCategoryDto | 200 | CategoryODataDto | — |
| DELETE | `/api/categories/{id}` | Admin | — | 204 | — | — |
| GET | `/api/admin/orders` | Admin | — | 200 | AdminOrderPageDto | status, paymentStatus, customerUserId, orderCodeKeyword, page, pageSize |
| GET | `/api/admin/orders/revenue` | Admin | — | 200 | AdminRevenueDto | — |
| GET | `/api/admin/orders/{orderId}` | Admin | — | 200 | AdminOrderDetailDto | — |
| POST | `/api/orders/{orderId}/cancel` | Customer | — | 200 | OrderStatusUpdateResultDto | — |
| POST | `/api/products/{productId}/images` | Admin | multipart:file | 201 | ProductImageDto | — |
| DELETE | `/api/products/{productId}/images/{imageId}` | Admin | — | 204 | — | — |
| PUT | `/api/products/{productId}/images/{imageId}/primary` | Admin | — | 204 | — | — |
| PUT | `/api/products/{productId}/images/order` | Admin | ReorderProductImagesDto | 204 | — | — |
| GET | `/api/admin/products/{productId}/images` | Admin | — | 200 | IReadOnlyList&lt;ProductImageDto&gt; | — |
| GET | `/api/products/{productId}/images` | Public | — | 200 | IReadOnlyList&lt;ProductImageDto&gt; | — |
| GET | `/api/reviews/me` | Customer | — | 200 | ReviewPageDto&lt;CustomerReviewDto&gt; | status, page, pageSize |
| GET | `/api/reviews/eligible-items` | Customer | — | 200 | ReviewPageDto&lt;EligibleReviewItemDto&gt; | page, pageSize |
| POST | `/api/reviews` | Customer | CreateReviewDto | 201 | CustomerReviewDto | — |
| PUT | `/api/reviews/{reviewId}` | Customer | UpdateReviewDto | 200 | CustomerReviewDto | — |
| DELETE | `/api/reviews/{reviewId}` | Customer | — | 204 | — | — |
| GET | `/api/admin/vouchers` | Admin | — | 200 | AdminVoucherPageDto | codeKeyword, discountType, status, sort, page, pageSize |
| GET | `/api/admin/vouchers/{voucherId}` | Admin | — | 200 | AdminVoucherViewDto | — |
| POST | `/api/admin/vouchers` | Admin | CreateVoucherDto | 201 | VoucherDto | — |
| PUT | `/api/admin/vouchers/{voucherId}` | Admin | UpdateVoucherDto | 200 | VoucherDto | — |
| PATCH | `/api/admin/vouchers/{voucherId}/status` | Admin | UpdateVoucherStatusDto | 200 | VoucherDto | — |
| PATCH | `/api/admin/orders/{orderId}/status` | Admin | UpdateOrderStatusRequestDto | 200 | OrderStatusUpdateResultDto | — |
| POST | `/api/admin/orders/{orderId}/cancel` | Admin | — | 200 | OrderStatusUpdateResultDto | — |
| POST | `/api/admin/orders/{orderId}/payments/cod/confirm` | Admin | — | 200 | CodPaymentSettlementResultDto | — |
| POST | `/api/admin/orders/{orderId}/payment/refund` | Admin | ConfirmRefundRequestDto | 200 | PaymentStateDto | — |
| GET | `/api/me/addresses` | Customer | — | 200 | IReadOnlyList&lt;UserAddressDto&gt; | — |
| GET | `/api/me/addresses/{addressId}` | Customer | — | 200 | UserAddressDto | — |
| POST | `/api/me/addresses` | Customer | UserAddressUpsertDto | 201 | UserAddressDto | — |
| PUT | `/api/me/addresses/{addressId}` | Customer | UserAddressUpsertDto | 200 | UserAddressDto | — |
| DELETE | `/api/me/addresses/{addressId}` | Customer | — | 204 | — | — |
| PATCH | `/api/me/addresses/{addressId}/default` | Customer | — | 200 | UserAddressDto | — |
| GET | `/api/notifications` | Customer | — | 200 | NotificationPageDto | isRead, type, page, pageSize |
| GET | `/api/notifications/unread-count` | Customer | — | 200 | UnreadNotificationCountDto | — |
| PATCH | `/api/notifications/{notificationId}/read` | Customer | — | 200 | NotificationDto | — |
| PATCH | `/api/notifications/read-all` | Customer | — | 200 | MarkAllNotificationsReadResultDto | — |
| GET | `/api/chat/messages` | Customer | — | 200 | ChatPageDto&lt;ChatMessageDto&gt; | page, pageSize |
| POST | `/api/chat/messages` | Customer | SendChatMessageDto | 201 | ChatMessageDto | — |
| PATCH | `/api/chat/read` | Customer | — | 200 | ChatReadResultDto | — |
| GET | `/api/chat/unread` | Customer | — | 200 | ChatUnreadDto | — |
| GET | `/api/chat/events` | Customer | — | 200 | text/event-stream | — |
| GET | `/api/admin/chat/conversations` | Admin | — | 200 | ChatPageDto&lt;ChatConversationDto&gt; | customerId, page, pageSize |
| GET | `/api/admin/chat/conversations/{customerId}/messages` | Admin | — | 200 | ChatPageDto&lt;ChatMessageDto&gt; | page, pageSize |
| POST | `/api/admin/chat/conversations/{customerId}/messages` | Admin | SendChatMessageDto | 201 | ChatMessageDto | — |
| PATCH | `/api/admin/chat/conversations/{customerId}/read` | Admin | — | 200 | ChatReadResultDto | — |
| GET | `/api/admin/chat/unread` | Admin | — | 200 | ChatUnreadDto | — |
| GET | `/api/admin/chat/events` | Admin | — | 200 | text/event-stream | — |
| GET | `/odata/v1/Products` | Public | — | 200 | ODataCollection&lt;ProductODataDto&gt; | $filter, $orderby, $select, $top, $skip, $count |
| GET | `/odata/v1/Products({key})` | Public | — | 200 | ProductODataDto | — |
| GET | `/odata/v1/Categories` | Public | — | 200 | ODataCollection&lt;CategoryODataDto&gt; | $filter, $orderby, $select, $top, $skip, $count |
| GET | `/odata/v1/Categories({key})` | Public | — | 200 | CategoryODataDto | — |
| GET | `/odata/v1/AdminProducts` | Admin | — | 200 | ODataCollection&lt;AdminProductODataDto&gt; | $filter, $orderby, $select, $top, $skip, $count |
| GET | `/odata/v1/AdminProducts({key})` | Admin | — | 200 | AdminProductODataDto | — |
