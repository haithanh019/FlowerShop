"use client";

import AdminPage from "@/components/layouts/admin-page";
import ButtonLink from "@/components/ui/button-link";
import ChatThread from "@/features/chat/chat-thread";
import ConversationList from "@/features/chat/conversation-list";
import { useConversations } from "@/features/chat/use-chat";

export default function AdminConversation({ accountId, customerId }) {
  const customer = useConversations(accountId, { customerId }).data?.items[0];
  return (
    <AdminPage
      title={customer?.name ?? "Tin nhắn"}
      action={
        <ButtonLink href="/admin/messages" prefetch={false} variant="secondary">
          Tất cả tin nhắn
        </ButtonLink>
      }
    >
      {customer && <p className="mb-3 text-sm wrap-anywhere text-muted">{customer.email}</p>}
      <div className="grid items-start gap-3 sm:gap-4 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="min-w-0 max-xl:hidden">
          <ConversationList accountId={accountId} selectedId={customerId} />
        </div>
        <ChatThread key={customerId} accountId={accountId} customerId={customerId} />
      </div>
    </AdminPage>
  );
}
