# Customer Notifications — 6.11

- `/notifications?unread=1&page=n` lists ten notifications per page. The filter and the page are in the URL.
- Title and text come from the Backend and are shown as plain text.
- A notification about an order links to `/orders/{id}`. Other targets must be plain paths inside this website, otherwise the notification has no link.
- Opening a linked notification, or pressing "Đánh dấu đã đọc", marks it as read. "Đánh dấu tất cả đã đọc" covers every page. Both are safe to repeat.
- The number in the header is read with the normal query cache (30 seconds) and after placing or cancelling an order. There is no background polling.
- The bell in the header opens the ten newest notifications in place (`NotificationBell`). They are read, together with the number, each time it opens. Opening one marks it as read; "Xem tất cả thông báo" leads to the page. It closes like the account menu.
