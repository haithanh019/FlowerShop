"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getChatPanel, openChat } from "@/features/chat/chat-panel-state";
import { getUnreadQueryOptions } from "@/features/chat/chat-service";
import { isNewAlert } from "@/features/chat/chat-seen";
import { useChatEvents } from "@/features/chat/use-chat-events";
import { closeNotice, notify } from "@/lib/ui/notify";
import { useAuth } from "@/providers/auth-provider";
import { truncateText } from "@/utils/text";

const NOTICE_ID = "chat";

function describe({ customerCount, latest }, isShop) {
  const content = truncateText(latest.content, 80);
  if (!isShop) return content;
  const newest = `${latest.customerName}: ${content}`;
  return customerCount > 1 ? `Từ ${customerCount} khách hàng. Mới nhất – ${newest}` : newest;
}

// One popup for all unread messages: it is updated in place, so many customers writing at once
// give one number instead of a pile of popups. It closes by itself, as it covers part of the page;
// the number at the chat button stays. Sonner stops the clock while the tab is in the background.
function ChatAlerts({ accountId, role }) {
  useChatEvents(accountId);
  const { data } = useQuery(getUnreadQueryOptions(accountId, role));
  const pathname = usePathname();
  const router = useRouter();
  const isShop = role === "Admin";
  const openPath = useRef(pathname);
  useEffect(() => {
    openPath.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!data) return;
    if (!data.latest) {
      closeNotice(NOTICE_ID);
      return;
    }
    const { customerId } = data.latest;
    const thread = `/admin/messages/${customerId}`;
    const panel = getChatPanel();
    // The open conversation shows the message itself.
    const isOnScreen = isShop
      ? openPath.current === thread || (panel.open && panel.customerId === customerId)
      : panel.open;
    if (isOnScreen || !isNewAlert(accountId, data.latest.createdAt)) return;
    function show() {
      const several = data.customerCount > 1;
      // The message pages have no panel.
      if (openPath.current.startsWith("/admin/messages")) {
        router.push(several ? "/admin/messages" : thread);
      } else {
        openChat(isShop && !several ? customerId : null);
      }
    }
    notify("info", `Bạn có ${data.messageCount} tin nhắn mới${isShop ? "" : " từ cửa hàng"}`, {
      id: NOTICE_ID,
      description: describe(data, isShop),
      duration: 15_000,
      action: { label: "Xem", onClick: show },
    });
  }, [accountId, data, isShop, router]);

  // Another account must not see the names or messages of this one.
  useEffect(() => () => closeNotice(NOTICE_ID), []);
  return null;
}

export default function SessionChatAlerts() {
  const { session } = useAuth();
  return session ? (
    <ChatAlerts key={session.accountId} accountId={session.accountId} role={session.role} />
  ) : null;
}
