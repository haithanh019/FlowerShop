import AccountShell from "@/components/layouts/account-shell";
import NotificationList from "@/features/notifications/notification-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Thông báo", robots: { index: false, follow: false } };

export default async function NotificationsPage({ searchParams }) {
  const accountId = await requireRouteRole("/notifications");
  const { page, unread } = await searchParams;
  return (
    <AccountShell current="/notifications">
      <NotificationList accountId={accountId} page={parsePage(page)} unreadOnly={unread === "1"} />
    </AccountShell>
  );
}
