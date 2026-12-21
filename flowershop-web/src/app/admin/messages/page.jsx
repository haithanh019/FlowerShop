import AdminPage from "@/components/layouts/admin-page";
import ConversationList from "@/features/chat/conversation-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Tin nhắn" };

export default async function AdminMessagesPage({ searchParams }) {
  const accountId = await requireRouteRole("/admin/messages");
  const { page } = await searchParams;
  return (
    <AdminPage title="Tin nhắn">
      <ConversationList accountId={accountId} page={parsePage(page)} />
    </AdminPage>
  );
}
