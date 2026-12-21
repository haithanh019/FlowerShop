import { notFound } from "next/navigation";
import AdminConversation from "@/features/chat/admin-conversation";
import { detailPath } from "@/lib/auth/route-access";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Tin nhắn với khách hàng" };

export default async function AdminConversationPage({ params }) {
  const { customerId } = await params;
  const path = detailPath("/admin/messages", customerId);
  if (!path) notFound();
  const accountId = await requireRouteRole(path);
  return <AdminConversation accountId={accountId} customerId={customerId.toLowerCase()} />;
}
