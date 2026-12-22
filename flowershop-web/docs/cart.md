# Shopping Cart — 6.7

The cart lives in the Backend and belongs to a signed-in Customer. There is no guest cart and nothing is stored in the browser.

- `src/features/cart/cart-service.js` maps `cart.get` and sends `cart.addItem`, `cart.updateItem` and `cart.removeItem` through the [private BFF](private-bff.md). These writes return 204, so the cart is read again after each one, including after a failure.
- Prices, line totals, the total quantity and the subtotal are the Backend values; the browser never calculates them. The total quantity counts every item, the subtotal leaves out unavailable items.
- `isAvailable` is false when the product is no longer sold or the stock is lower than the quantity. The API does not say which, so the message covers both.
- The stock number is not public. A quantity that is too high is refused with `INSUFFICIENT_STOCK` and the previous quantity stays.
- One change is sent at a time. Typed quantities are sent on Enter or blur, not on every key. Writes are never retried automatically: adding twice would add the quantity twice.

## Where it appears

- Product page: quantity, "Thêm vào giỏ" and "Mua ngay" for customers. An added product is confirmed by the notice with "Xem giỏ hàng", a login link for guests, nothing for administrators or products out of stock.
- Header: total quantity for customers. If it cannot be read, the cart link stays without a number.
- Header, with a mouse resting on the cart link (`CartPreview`): the first four flowers, the subtotal and links to the cart and the checkout. Not on the cart and checkout pages. Touch and keyboard use the link itself.
- `/cart`: items, quantities, removal, the subtotal, the amount missing for free delivery (`FREE_SHIPPING_FROM`, display only) and the flowers seen last. The order button leads to [checkout](checkout.md).
