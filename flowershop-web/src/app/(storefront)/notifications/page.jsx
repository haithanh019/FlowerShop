import NotificationList from "@/features/notifications/notification-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Thông báo", robots: { index: false, follow: false } };

export default async function NotificationsPage({ searchParams }) {
  const accountId = await requireRouteRole("/notifications");
  const { page, unread } = await searchParams;
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12"
    >
      <NotificationList accountId={accountId} page={parsePage(page)} unreadOnly={unread === "1"} />
    </main>
  );
}
