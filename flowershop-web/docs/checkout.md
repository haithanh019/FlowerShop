# Checkout and Voucher — 6.8

`/checkout` places one order from the whole cart: address, optional voucher, optional note, and cash on delivery or bank transfer. `orders.quote` names the methods that work for the current total; without payOS keys the Backend names only COD.

## No duplicate orders

- Every press of "Đặt hàng" sends a new `checkoutRequestId`. The Backend uses it to recognise a repeated request. Nothing is retried automatically.
- If no usable answer arrives (timeout, lost connection, 5xx, unreadable response), the order may exist. The page then keeps the exact request and only offers "Kiểm tra lại", which sends the same ID and the same content: the Backend returns the existing order, or creates it once.
- A 400, 404 or 409 means that no order was created, so the form is available again.
- The request is kept in the page only. After a reload the customer can look in [order history](orders.md).

## Delivery area

The shop delivers only in the former province Quảng Bình (`Shipping:Province` in the Backend, `DELIVERY_PROVINCE` here; a unit test compares them). An older address elsewhere is shown but cannot be chosen, and the Backend refuses it with `SHIPPING_AREA_NOT_SUPPORTED`.

## Bank transfer

- The order is saved first and keeps its stock until `payment.expiresAt`. The customer then opens the payOS page with “Thanh toán ngay”, here or later on the [order page](orders.md).
- The values that payOS adds to the return address are ignored. Only the Backend decides whether an order is paid.

## Amounts

- All amounts come from the Backend. `orders.quote` gives the shipping fee, discount and total, with or without a voucher, and the order button waits for it. The order carries the total on screen (`expectedTotalAmount`); if the real one differs, the Backend refuses with `CHECKOUT_TOTAL_CHANGED` and the page asks for the amounts again. The success view shows the stored amounts.
- A quote is used only while the typed code and the cart subtotal are the ones it was made for. A typed code that has not been applied blocks the order, so a discount is never silently lost.
- A quote reserves nothing. Checkout checks the voucher again and can refuse it.
- Up to 50 available vouchers are listed; other codes can be typed. The voucher and the note stand behind one line each until they are needed.
- On phones the order bar takes the place of the navigation (`BuyBar alone`), and a refusal scrolls into view, because the button is far from the message.
