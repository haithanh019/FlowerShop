# Chat Between Customers And The Shop

- A customer has one conversation with the shop at `/messages`. An administrator sees all of them at `/admin/messages` and answers at `/admin/messages/{customerId}`.
- Text only, 1 to 1000 characters. Enter sends, Shift+Enter starts a new line. A conversation loads 20 messages at a time, the newest first.
- An open conversation marks the messages of the other side as read.

## Realtime

1. `ChatAlerts` in the root layout opens `EventSource("/api/chat-events")` for every signed-in account.
2. The BFF adds the token of the session cookie and passes the stream of the Backend on (`chat.events` or `adminChat.events`). The browser never sees the token or the address of the Backend. This is why the site uses server-sent events and not a direct SignalR connection, and it needs no extra package.
3. A signal carries no content. The page reads its chat queries again through the private BFF, so the account and role checks stay in one place and a lost connection loses nothing.

The browser reconnects by itself, and after an error answer the page tries again every 10 seconds. A hidden page closes its connection and catches up when it is shown again. The Backend ends the stream when the token expires.

A server in front of the website must not buffer `/api/chat-events` or close it before 20 seconds of silence.

## Popup

- One popup for all unread messages, updated in place: "Bạn có 3 tin nhắn mới", with the number of customers and the newest message. It stays until it is opened, closed or read.
- "Xem" opens the conversation, or the list when several customers wrote.
- The open conversation gives no popup. A message is announced once in a tab, also after a reload; only its time is kept in `sessionStorage`.
- The numbers in the header, in the quick links and in the admin menu use the same query.
