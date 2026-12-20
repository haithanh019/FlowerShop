# Admin Orders — 6.12

- `/admin/orders?status=0&code=FS&page=2` lists every order. Filters and page are in the URL; unusable values are ignored.
- `/admin/orders/{id}` shows the order, the customer email and only the action that is possible next: confirm, prepare, ship, record the COD cash, deliver. Pending and confirmed orders can also be cancelled.
- `?payment=6` lists the orders that wait for a refund; the overview counts them. The shop sends the money back by hand and then enters the code of that transfer. The amount is what the customer really transferred (`onlineReceivedAmount`), which can differ from the order total.
- A transfer order can only be confirmed after the money arrived.
- Cash must be recorded before an order can be marked as delivered. The Backend checks every step again; after a refusal the page shows the real status.
- Every action asks for confirmation, because none of them can be undone.

Shared admin pieces: `AdminPage`, `FilterForm`, `ConfirmAction`, `QueryState`, `mapPage`, `buildListHref`.
