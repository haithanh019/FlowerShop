import AccountShell from "@/components/layouts/account-shell";
import PageTitle from "@/components/ui/page-title";
import ChatThread from "@/features/chat/chat-thread";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Nhắn tin", robots: { index: false, follow: false } };

export default async function MessagesPage() {
  const accountId = await requireRouteRole("/messages");
  return (
    <AccountShell current="/messages">
      <PageTitle className="mb-3 px-2 sm:mb-4 sm:px-0">Nhắn tin với cửa hàng</PageTitle>
      <ChatThread accountId={accountId} />
    </AccountShell>
  );
}
