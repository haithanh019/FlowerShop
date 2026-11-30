# Notification Management — 5.12.1

Source baseline: `8ca3d3990d02e5bea715b030db62f8754c3b2cbc` (develop). This is a design proposal, not an applied migration or a runtime acceptance report.

## Existing model

`Notification : BaseEntity` has UserId, Type, Title, Content, TargetUrl, ReadAt and computed IsRead. The existing Type enum is Unknown=0, Order=1, Payment=2, Promotion=3, System=4; the database permits only 1–4. The required User FK is NO ACTION. Title/Content are nvarchar(200)/nvarchar(4000); TargetUrl is nullable nvarchar(2048); timestamps use datetime2(3). The existing general and filtered unread indexes have UserId, CreatedAt keys. DbContext already exposes Notifications. No notification service or controller appears in the audited repository tree.

## MVP scope and proposed schema

Customer in-app notifications only; no email, external push, SignalR, Admin broadcast, public create endpoint, historical event backfill or deletion in this MVP. Promotion/System types stay reserved for future server-originated producers.

Keep current entity, enum and schema. Add nullable `OrderId` (Guid, FK Orders.Id, NO ACTION) and nullable `EventKind` (new enum NotificationEventKind, int). Legacy notifications keep both null. For the order-event writer require both non-null and ensure recipient == Order.UserId; UserId is never caller-controlled. Proposed CHECK requires both fields null or both fields non-null with a valid kind and matching Type. Use explicit IS NOT NULL checks because SQL CHECK permits UNKNOWN. Unique filtered index `UX_Notifications_OrderId_EventKind` on (OrderId, EventKind) WHERE both are not null. This permits one notification per order event; the existing lifecycle has no repeated transition. An eventual workflow that repeats events must redesign identity rather than reuse this constraint. Keep original indexes initially; add or replace with (UserId, CreatedAt, Id) only after reviewing workload, and never drop the filtered unread index without equivalent support. Audit legacy data before adding any constraints. Do not change Order status, payment, stock or voucher schemas. No migration is delivered in 5.12.1.

| Kind (proposed int) | Type | Producer | Meaning |
|---|---|---|---|
| OrderPlaced (1) | Order | CheckoutService | New committed checkout only |
| OrderConfirmed (2) | Order | AdminOrderStatusService | Pending → Confirmed |
| OrderPreparing (3) | Order | AdminOrderStatusService | Confirmed → Preparing |
| OrderShipping (4) | Order | AdminOrderStatusService | Preparing → Shipping |
| OrderDelivered (5) | Order | AdminOrderStatusService | Shipping → Delivered after COD paid |
| OrderCancelled (6) | Order | OrderCancellationService | Allowed customer/admin cancellation |
| CodPaymentCollected (7) | Payment | CodPaymentSettlementService | Shipping, COD payment collected |

## Transaction contract

`UnitOfWork.ExecuteCoreAsync` opens ReadCommitted transaction, optionally acquires exclusive transaction-owned application lock, runs callback, saves tracked changes and commits. The internal writer stages a Notification using the caller's IUnitOfWork and never opens a nested transaction or commits independently. In checkout stage after successful validation and order AddAsync, only in the new-order branch; never in the replay branch (including cancelled replays). In status update stage after changing status, in cancellation after voucher/stock restoration and payment cancellation, and in settlement after setting Paid/PaidAt. Any notification insertion failure rolls back the business transaction, including stock/voucher changes; no best-effort catch-and-ignore. Do not dispatch external messages inside the SQL transaction; future external channels require an outbox. Existing cart/order/voucher/product lock order is unchanged; no additional user notification lock is acquired by the writer. The unique index is a last line of defense; duplicate business transitions are rejected by existing services, and replay produces no new row. No retroactive notifications for existing historical orders.

Titles and content are server-generated plain text (Vietnamese default proposed, no user-supplied HTML); include only order code/status where useful, not addresses, phone, secrets or payment credentials. Build a relative internal target such as `/orders/{orderId:D}` from a trusted ID, subject to FE route confirmation; prefer structured OrderId on FE. Existing target URLs are untrusted and should be suppressed if not valid internal paths. Neither TargetUrl nor a notification grants access to an order. Use existing order ownership authorization on destination.

## REST proposal

All endpoints require JWT Customer role and active account; actor GUID comes from sub. NoStore. No public create/delete endpoint. All reads/writes scoped to the actor; foreign and absent IDs produce same 404. No exposed UserId in response.

| Method | Route | Response |
|---|---|---|
| GET | /api/notifications?isRead=false&type=1&page=1&pageSize=10 | 200 page |
| GET | /api/notifications/unread-count | 200 { unreadCount } |
| PATCH | /api/notifications/{notificationId}/read | 200 notification DTO |
| PATCH | /api/notifications/read-all | 200 { markedCount } |

DTO fields: NotificationId, Type, Title, Content, TargetUrl, OrderId, EventKind, IsRead, ReadAtUtc, CreatedAtUtc. Page includes Items, Page, PageSize, TotalCount, TotalPages. Defaults page=1/pageSize=10, limit 50; validate offset overflow, type 1–4. Filter before Count/Skip/Take, order by CreatedAt DESC, Id DESC. Count and list are separate reads, not a snapshot. Project IsRead from ReadAt != null (not the ignored CLR property).

Mark-as-read is idempotent; preserve the first ReadAt and UpdatedAt on repeat. Use atomic conditional UPDATE scoped to UserId and Id, WHERE ReadAt IS NULL; reread owner row to distinguish absent/foreign from already-read. Mark all uses a single owner-scoped UPDATE WHERE ReadAt IS NULL and returns affected row count. Concurrent calls must never overwrite existing ReadAt. Mark-all covers rows matched by that statement, not notifications committed after it. Timestamps UTC to milliseconds; use max(now, CreatedAt) for read time if the clock moves backward. Do not require a cart/order lock for read operations. An inactive account fails access check even with an unexpired token (same current service convention, not an atomic revocation guarantee).

## Verification plan

- Baseline SQL audit only on FlowerShop_Test, no writes. Empty table is not evidence that the future workflows pass.
- Schema tests: enum/nullable pair, event/type consistency, unique event, FK; preserve existing index and historical records.
- Command/query tests: wrong role/inactive, foreign ID, first read/repeat, concurrent read/read-all, filter before paging, stable tie-breaker, unread count, safe target, unknown type and invalid offset.
- Lifecycle: real checkout, replay, status progression, settlement then delivery, both cancellation paths, rejected transition and rollback; each committed event has correct recipient/type/kind and one row. Concurrent duplicate checkout or cancellation must not duplicate notifications. Inject failure after staging to demonstrate rollback of business changes and notification. Include voucher and COD regressions.
- Existing order/checkout/voucher tests may construct services directly or delete fixtures using ExecuteDeleteAsync. Before 5.12.5 inspect all constructors and cleanup paths; delete only fixture-owned notifications before orders/users, including test hosts with real writer. Never change FK to Cascade merely to accommodate test cleanup. Test against a migrated, isolated FlowerShop_Test with MARS disabled.
- At final gate verify no duplicate event, wrong recipient, invalid type/event mapping or orphaned links; verify only post-rollout events where creation coverage is known. Historical orders without notifications are not violations. Full regression, repeated concurrency, API contract and SQL audit required.

Design choices (pending user review): structured OrderId + EventKind, Vietnamese templates, four endpoints, no deletion or historical backfill, fail-closed transactional insertion. Source review does not establish actual database state or test results.
