# Backend phase 2 — payments, mails, notices, limits

Configuration keys are listed in `backend-deployment-readiness.md`, endpoints in `backend-api-inventory.md`.

## Price

- `POST /api/orders/checkout/quote` returns subtotal, delivery fee, discount, total and the payment methods for that total. Checkout accepts `expectedTotalAmount` and answers 409 `CHECKOUT_TOTAL_CHANGED` when the real total differs.
- `Shipping:Fee` is the normal fee. `Shipping:Tiers` lowers it for larger orders, by the subtotal before the discount. The values are in `appsettings.json`.
- `Shipping:Province` names the only province the shop delivers to, as it was before the merger of 2025. Checkout answers 409 `SHIPPING_AREA_NOT_SUPPORTED` for any other address. Without the key every address is accepted.

## Bank transfer with payOS

1. Checkout holds the stock for 15 minutes (`ExpiresAt`).
2. `POST /api/orders/{id}/payment/link` opens the payment page, `POST /api/orders/{id}/payment/refresh` asks payOS for the state.
3. payOS calls `POST /api/payments/payos/webhook`. The signature is checked and the state is then read from payOS itself. A repeated message changes nothing.
4. A job runs every minute: it closes links of cancelled orders and cancels unpaid orders one minute after they expire. If payOS does not answer, it waits up to an hour.

| Money | Result |
|---|---|
| Right amount, order open | Payment is Paid; the administrator can confirm the order |
| Other amount | Order stays unpaid with AMOUNT_MISMATCH; cancelling it asks for a refund |
| After cancellation | Payment is RefundPending; the order is not reopened |
| Paid order is cancelled | Payment is RefundPending |

The administrator sends refunds by hand and records the bank reference with `POST /api/admin/orders/{id}/payment/refund`.

## Mails and Telegram

- Messages are rows in `OutboxMessages`, written in the transaction of the order. A job sends them every 10 seconds. A failure waits 2 minutes, then longer each time; after 8 attempts or 2 days the message is given up. A crash right after sending can repeat a message, never lose one.
- `Status` is 0 waiting, 1 sent, 2 given up. `LastError` names the reason without message content.
- Mails: order placed, paid, shipping, delivered, cancelled, refunded, password reset, email verification.
- Telegram: new order, paid, cancelled by the customer, refund needed, stock down to 5. At most 18 notices a minute.

Telegram setup: create a bot with BotFather, add it to one private group, write a message there, and read the group number from `getUpdates`. Put both values in the configuration, never in Git or chat.

## Chat

- `ChatMessages` holds one conversation for each customer. `AdminId` is empty when the customer wrote the message; `ReadAt` is when the other side read it.
- `/api/chat/*` is the customer's own conversation, `/api/admin/chat/*` all of them. Text only, 1 to 1000 characters.
- `GET .../events` is a stream of server-sent events: `changed` means read again, `idle` comes every 20 seconds. It carries no content and ends when the token expires.
- The signals live in the memory of one server. A second server would need a shared channel, such as Redis.

## Simultaneous requests

- When two statements wait for each other, SQL Server ends one with error 1205. Reading and marking chat messages and notifications then run again by themselves, at most three times (`DeadlockRetry`). It is not for work inside a transaction.
- Keep `READ_COMMITTED_SNAPSHOT` on, so reading never waits for writing. `dotnet ef database update` switches it on only when it creates the database itself.

## Accounts and limits

- Codes in mails: 30 minutes for a password, 24 hours for an email, one use, only the newest. The database keeps the hash.
- A new password raises `Users.SessionVersion`, which ends all sessions.

| Limit | Counted for |
|---|---|
| 10 sign-ins a minute | customer address |
| 20 failed sign-ins in 15 minutes | account |
| 5 registrations in 10 minutes | customer address |
| 10 uses of forgot, reset and verify in 10 minutes | customer address |
| 1 mail a minute and 5 an hour of each account kind | account |
| 20 payment links and refreshes a minute | account |
| 30 chat messages a minute, 20 open chat streams | account |

## Accepted only by the owner

- One real payOS transfer, and its refund recorded by an administrator.
- One real Telegram notice.
- How the mails look in a real mailbox.
