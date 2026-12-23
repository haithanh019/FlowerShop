# Customer Orders — 6.9

- `/orders?status=3&page=n`: ten orders per page, newest first. The status and the page are in the URL, so Back returns to them.
- Each order shows the picture and name of its first product (`firstProductId`, `firstProductName`, `productCount` of `OrderSummaryDto`), how far it is, and what can be done next. An answer without these fields shows the order code instead.
- "Mua lại" (`useReorder`) reads the order and adds its products to the cart one after the other. Products the Backend refuses are named; if all are refused the page stays open.
- `/orders/{orderId}`: items, amounts, the address at the time of ordering, payment and note. The Backend returns `ORDER_NOT_FOUND` for another customer's order.
- The route guard accepts `/orders/{guid}` in exactly that form, so login can return to one order without opening other paths.
- A customer can cancel only while the order is "Chờ xác nhận" (Pending). The button follows the status that was read; the Backend decides again, and the order is read again after every attempt, also a failed one.
- An unpaid transfer order shows the payment deadline and “Thanh toán ngay”. While the page is open, it calls `orders.refreshPayment` every 10 seconds, so the result appears even if the payOS webhook cannot reach the Backend.
- `createdAt` is UTC but arrives without `Z`. `order-service.js` adds it before the time is shown in Vietnam time.
