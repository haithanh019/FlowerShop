"use client";

import { usePathname } from "next/navigation";
import CountBadge from "@/components/common/count-badge";
import Icon from "@/components/ui/icon";
import ChatCount from "@/features/chat/chat-count";
import {
  CHAT_PAGE_PATH,
  closeChat,
  openChat,
  useChatPanel,
} from "@/features/chat/chat-panel-state";
import { useAuth } from "@/providers/auth-provider";
import { cn } from "@/utils/cn";
import { isActivePath } from "@/utils/navigation";

// Opens and closes the chat. It stands in the corner, and on phones in the bar at the bottom.
export default function ChatButton({ className, labelClassName, iconClassName = "size-5" }) {
  const pathname = usePathname();
  const isShop = useAuth().session?.role === "Admin";
  const { open, customerId } = useChatPanel();
  if (isActivePath(pathname, CHAT_PAGE_PATH)) return null;
  return (
    <button
      type="button"
      data-chat-button
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={() => (open ? closeChat() : openChat(customerId))}
      className={className}
    >
      <Icon name={open ? "chevron" : "chat"} className={cn(iconClassName, open && "rotate-90")} />
      <span className={labelClassName}>{isShop ? "Tin nhắn" : "Nhắn tiệm"}</span>
      <ChatCount>{(count) => <CountBadge count={count} unit="tin mới" />}</ChatCount>
    </button>
  );
}
