# Customer Reviews — 6.10

Public reviews on product pages are described in [products.md](products.md). `/reviews` is for the signed-in customer.

- "Sản phẩm chờ đánh giá" lists delivered and paid purchases without a review. The Backend decides eligibility and checks it again when a review is sent.
- A purchase can be reviewed once. Removing a review is final: the same purchase cannot be reviewed again, and the confirmation says so.
- Rating is 1 to 5, the comment is optional and at most 2000 characters. A blank comment is sent as `null`.
- A review hidden by the shop stays visible to its author with the reason, and can still be edited or removed. Editing does not publish it again.
- After every change the customer's lists and the cached product reviews, averages and product lists are read again.
