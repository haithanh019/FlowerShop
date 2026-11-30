# Notification integration and regression testing — 5.12.7

## Acceptance matrix

| Case | Exercise | Expected invariant |
|---|---|---|
| DeliveryLifecycle | Customer login, checkout with voucher, mark placed read, replay, second customer checkout, status progression, reject unpaid delivery, COD confirm, reject duplicate settlement, delivery, reject duplicate delivery, list/count/paging/mark-all | Six unique events for delivered order; correct owner, event type, canonical target, content, persisted UTC dates, no-store successful HTTP responses; replay retains first read; Bob's notification unaffected; stock and payment/voucher state consistent |
| CancellationLifecycle (customer) | Customer checkout, mark placed read, foreign cancellation rejected, customer cancel, duplicate cancel rejected, checkout replay | Exactly placed/cancelled, cancellation unread, first read retained, stock restored and voucher use released, COD payment cancelled |
| CancellationLifecycle (admin) | Same scenario using admin cancellation endpoint | Same invariants; notification belongs to customer, not admin |
| ParallelHttpRequests | Two parallel HTTP checkouts with same request ID, confirm, parallel single-read and mark-all, repeat single-read in parallel | One 201 and one 200 replay, one placed event; both rows read, first timestamps immutable, stock/voucher deducted once |

The new HTTP lifecycle tests complement the existing NotificationSchemaTests, NotificationDtoValidationTests, NotificationMapperTests, NotificationQueryServiceTests, NotificationCommandServiceTests, NotificationEventIntegrationTests and NotificationHttpTests. Existing service-level tests cover failure after staging/saving notification, duplicate event SQL failure, rollback of voucher/stock/payment and separate concurrent requests. Full regression must also cover auth, checkout, order, payment, voucher and review.

## Fixture and limits

Every scenario uses distinct customer/admin IDs, products, carts, addresses and voucher. `TestApiFactory` checks database name and MARS. No test deletes global data. Cleanup removes only fixture notifications before related orders and users, and child payment/order/cart rows before parents. Test host uses real DI and real SQL Server, not an in-memory database. The client-side gate releases two HTTP requests together but does not guarantee overlap within SQL Server; repeated execution supplements existing service concurrency coverage. List/count comparisons are made only while this fixture is quiescent; they are not promised to be an atomic snapshot in production. No historical backfill is expected. No live FE, load testing or production deployment is performed.

## Acceptance evidence (fill locally)

- Build output: pending
- NotificationLifecycleHttpTests: pending (expected 4/4)
- All notification tests: pending
- Repeated concurrency runs (5): pending
- Full solution regression: pending

Advance to 5.12.8 only after all gates pass. This plan is not a release report.
