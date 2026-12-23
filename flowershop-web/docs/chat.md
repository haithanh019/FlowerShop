# Chat Between Customers And The Shop

- `ChatButton` ("Nhắn tiệm") opens the chat over the current page and closes it again. It is always in the bottom right corner, below the open chat; on phones it is in the bar at the bottom instead, because only the small `ContactButtons` (Zalo and Facebook) float over the content there. `ChatDock` in the root layout holds the corner button and the open chat. A customer has one conversation with the shop and uses only this panel. A guest is asked to sign in there and comes back to the same page.
- An administrator gets the same button ("Tin nhắn") with a list of customers, and can also use the pages `/admin/messages` and `/admin/messages/{customerId}`. Those pages have no button, because they show the same conversations.
- `chat-panel-state.js` keeps whether the chat is open and with whom, so it stays open while the visitor moves to another page. `openChat()` opens it from anywhere; server components use `OpenChatButton`.
- Text only, 1 to 1000 characters. Enter sends, Shift+Enter starts a new line. A conversation loads 20 messages at a time, the newest first.
- An open conversation marks the messages of the other side as read.

## Realtime

1. `ChatAlerts` in the root layout opens `EventSource("/api/chat-events")` for every signed-in account.
2. The BFF adds the token of the session cookie and passes the stream of the Backend on (`chat.events` or `adminChat.events`). The browser never sees the token or the address of the Backend. This is why the site uses server-sent events and not a direct SignalR connection, and it needs no extra package.
3. A signal carries no content. The page reads its chat queries again through the private BFF, so the account and role checks stay in one place and a lost connection loses nothing.

The browser reconnects by itself, and after an error answer the page tries again every 10 seconds. A hidden page closes its connection and catches up when it is shown again. The Backend ends the stream when the token expires.

A server in front of the website must not buffer `/api/chat-events` or close it before 20 seconds of silence.

## Popup

- One popup for all unread messages, updated in place: "Bạn có 3 tin nhắn mới", with the number of customers and the newest message. It closes after 15 seconds or once read; the clock stops while the tab is in the background, and the number at the button stays.
- "Xem" opens the conversation in the panel, or the list when several customers wrote. On the message pages of the shop it opens the page instead.
- The open conversation gives no popup. A message is announced once in a tab, also after a reload; only its time is kept in `sessionStorage`.
- The numbers on the button and in the admin menu use the same query.

## Asking from a page

- `AskShopButton` on a product and on an order opens the chat with the subject already written. The customer sends it; nothing is sent by itself.
- Unsent text stays when the chat is closed. A guest who signs in from the chat finds it open again with the same text (`sessionStorage`, removed once used).
