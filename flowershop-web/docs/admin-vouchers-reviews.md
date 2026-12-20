# Admin Vouchers and Reviews — 6.12

## Vouchers

- `/admin/vouchers` filters by code, discount type and status. A voucher can be paused and enabled again; vouchers are never deleted.
- `/admin/vouchers/new` and `/admin/vouchers/{id}` share one form. The code cannot change after creation.
- Times are entered in Vietnam time and sent in UTC. An untouched time is sent exactly as stored, because the form shows minutes only.
- Numbers are typed without grouping: `50000`, not `50.000`. Empty limits mean no limit.
- Once a voucher was used in an order, the Backend refuses changes of its discount, minimum order and start time.

## Reviews

- `/admin/reviews` filters by status and rating. Hiding needs a reason, which the author of the review can read. A hidden review can be shown again; a review deleted by its author cannot.
