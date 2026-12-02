# Notification REST API — 5.12.6

Implementation contract; not a runtime acceptance report. The existing query and command services from 5.12.3–5.12.4 and producer integration from 5.12.5 are prerequisites.

## Authentication and privacy

All four routes require a valid JWT Bearer token with the Customer role. The actor comes exclusively from `sub`, not from a query parameter or body. Existing JWT validation and application access checks verify the account is active. Successful responses have `Cache-Control: no-store` (also no-cache through MVC's ResponseCache configuration). No public create/delete route, admin broadcast, OData or push transport is added. The frontend must continue to authorize access to any linked order independently and render notification content as plain text.

## GET /api/notifications

Optional query parameters: `isRead` (boolean), `type` (1 Order, 2 Payment, 3 Promotion, 4 System), `page` (default 1), `pageSize` (default 10, range 1–50). The current ASP.NET Core enum binder may also accept valid enum names. Invalid values, offset overflow and binding failures return 400. Apply filters before Count and pagination. Order by CreatedAt DESC, Id DESC (SQL Server GUID ordering). Count and page are separate reads, not a snapshot. Page beyond the last returns empty items with unchanged total count. No results means totalPages = 0.

Example: `GET /api/notifications?isRead=false&type=1&page=1&pageSize=10`

```json
{
  "items": [{
    "notificationId": "a45b517e-9358-45e3-826e-a643c59e046a",
    "type": 1,
    "title": "Đặt hàng thành công",
    "content": "Đơn hàng FS-001 đã được tạo thành công.",
    "targetUrl": "/orders/8a4aa123-9912-4393-b07c-5fd7de454baa",
    "orderId": "8a4aa123-9912-4393-b07c-5fd7de454baa",
    "eventKind": 1,
    "isRead": false,
    "readAtUtc": null,
    "createdAtUtc": "2026-11-30T10:00:00Z"
  }],
  "page": 1,
  "pageSize": 10,
  "totalCount": 1,
  "totalPages": 1
}
```

Illustrative values only. `orderId` and `eventKind` may both be null for legacy rows; `targetUrl` may be null if absent/unsafe. `type` and `eventKind` use numeric JSON enum values under current API serialization. EventKind: OrderPlaced=1, OrderConfirmed=2, OrderPreparing=3, OrderShipping=4, OrderDelivered=5, OrderCancelled=6, CodPaymentCollected=7. All timestamps are UTC. Route `/orders/{orderId}` is provisional until FE routing is finalized.

## GET /api/notifications/unread-count

200: `{ "unreadCount": 2 }`. Count is independent of the current list filter/page and scoped to the actor and valid linked order ownership.

## PATCH /api/notifications/{notificationId}/read

No body required. 200: the NotificationDto shape above with `isRead: true` and first `readAtUtc`. Replays preserve the initial read timestamp. Nonexistent/foreign/invalid linked ownership returns the same 404 `NOTIFICATION_NOT_FOUND`. Empty GUID returns 400 `NOTIFICATION_ID_REQUIRED`; malformed GUID does not match the route and returns 404.

## PATCH /api/notifications/read-all

No body required. 200: `{ "markedCount": 2 }`. The count is the affected rows in this operation, not the total read count. Repeated requests return zero if no new unread notifications exist. Notifications committed later may remain unread.

## Errors

- 400: validation or model binding. MVC may return ValidationProblemDetails with `errors`; the global exception handler returns ProblemDetails for service validation. Do not assume every error has the same JSON shape.
- 401: no valid JWT or inactive/missing account.
- 403: valid token for a non-Customer role.
- 404: missing or foreign notification, same service error detail; malformed GUID may return a routing 404 without that detail.
- 405: unsupported methods on a matched route.

## Frontend integration

Load list and unread count independently, refresh count after successful commands, replace a row with the returned DTO on single-read, and refresh the list after mark-all. Do not assume count/list are an atomic snapshot. Handle 401 by the existing authentication workflow and 403 as forbidden. Never navigate to arbitrary external URLs supplied by a notification. No historical event backfill.
