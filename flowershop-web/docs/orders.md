# Customer Orders — 6.9

- `/orders?page=n`: ten orders per page, newest first. The page is in the URL, so Back returns to it.
- `/orders/{orderId}`: items, amounts, the address at the time of ordering, payment and note. The Backend returns `ORDER_NOT_FOUND` for another customer's order.
- The route guard accepts `/orders/{guid}` in exactly that form, so login can return to one order without opening other paths.
- A customer can cancel only while the order is "Chờ xác nhận" (Pending). The button follows the status that was read; the Backend decides again, and the order is read again after every attempt, also a failed one.
- An unpaid transfer order shows the payment deadline and “Thanh toán ngay”. While the page is open, it calls `orders.refreshPayment` every 10 seconds, so the result appears even if the payOS webhook cannot reach the Backend.
- `createdAt` is UTC but arrives without `Z`. `order-service.js` adds it before the time is shown in Vietnam time.
