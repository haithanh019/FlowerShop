"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import CountBadge from "@/components/common/count-badge";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import Icon from "@/components/ui/icon";
import ChatCount from "@/features/chat/chat-count";
import {
  closeChat,
  keepChatForSignIn,
  openChat,
  resumeChat,
  useChatPanel,
} from "@/features/chat/chat-panel-state";
import ChatThread from "@/features/chat/chat-thread";
import ConversationList from "@/features/chat/conversation-list";
import { useConversations } from "@/features/chat/use-chat";
import { useAuth } from "@/providers/auth-provider";
import { cn } from "@/utils/cn";

const PAGE_PATH = "/admin/messages";
const HEADER_CONTROL_CLASSES =
  "grid size-11 shrink-0 place-items-center rounded-full text-white hover:bg-white/15";

function CustomerName({ accountId, customerId }) {
  return useConversations(accountId, { customerId }).data?.items[0]?.name ?? "Tin nhắn";
}

function PanelContent({ pathname, customerId, asked }) {
  const { status, session, refreshSession } = useAuth();
  if (status === "loading") return <LoadingState label="Đang kiểm tra phiên..." />;
  if (!session) {
    const failed = status === "unavailable";
    return (
      <div className="m-auto grid justify-items-center gap-4 p-6 text-center">
        <Icon name="chat" className="size-10 text-primary" />
        <p className="text-sm text-muted">
          {failed
            ? "Không thể kiểm tra phiên."
            : "Đăng nhập để nhắn tin với cửa hàng và nhận câu trả lời ngay tại đây."}
        </p>
        {failed ? (
          <Button onClick={() => void refreshSession()}>Thử lại</Button>
        ) : (
          <ButtonLink
            href={`/login?next=${encodeURIComponent(pathname)}`}
            prefetch={false}
            onClick={keepChatForSignIn}
          >
            Đăng nhập
          </ButtonLink>
        )}
      </div>
    );
  }
  const { accountId, role } = session;
  if (role === "Admin" && !customerId) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ConversationList accountId={accountId} onSelect={openChat} />
      </div>
    );
  }
  const customer = role === "Admin" ? customerId : undefined;
  return (
    <ChatThread
      key={customer}
      fill
      accountId={accountId}
      customerId={customer}
      draftVersion={asked}
    />
  );
}

function ChatPanel({ pathname, isShop, accountId, customerId, asked }) {
  const panel = useRef(null);

  // With a mouse the visitor can type at once; on a touch screen the keyboard would cover the chat.
  useEffect(() => {
    const field = window.matchMedia?.("(pointer: fine)").matches
      ? panel.current.querySelector("textarea")
      : null;
    (field ?? panel.current).focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [customerId, asked]);

  function closeOnEscape(event) {
    if (event.key === "Escape" && !event.nativeEvent.isComposing) closeChat();
  }

  return (
    <section
      ref={panel}
      role="dialog"
      aria-labelledby="chat-panel-title"
      tabIndex={-1}
      data-chat-panel
      onKeyDown={closeOnEscape}
      className="fixed right-4 bottom-(--panel-bottom) z-40 flex h-[min(36rem,calc(100dvh-var(--panel-bottom)-var(--panel-top)))] w-96 flex-col overflow-hidden rounded-panel border border-border bg-surface shadow-panel transition-[opacity,translate] duration-(--motion-duration-normal) ease-brand outline-none max-sm:inset-x-2 max-sm:w-auto 2xl:right-3 starting:translate-y-4 starting:opacity-0"
    >
      <header className="flex items-center gap-1 bg-primary py-1 pr-1 pl-4 text-white [--color-focus:var(--color-white)]">
        {isShop && customerId && (
          <button
            type="button"
            aria-label="Tất cả cuộc trò chuyện"
            onClick={() => openChat()}
            className={`${HEADER_CONTROL_CLASSES} -ml-3`}
          >
            <Icon name="chevron" className="size-5 rotate-180" />
          </button>
        )}
        <h2 id="chat-panel-title" className="mr-auto truncate font-semibold">
          {!isShop ? (
            "Chat với shop"
          ) : customerId ? (
            <CustomerName accountId={accountId} customerId={customerId} />
          ) : (
            "Tin nhắn"
          )}
        </h2>
        {isShop && (
          <Link
            href={customerId ? `${PAGE_PATH}/${customerId}` : PAGE_PATH}
            prefetch={false}
            aria-label="Mở trang Tin nhắn"
            onClick={closeChat}
            className={HEADER_CONTROL_CLASSES}
          >
            <Icon name="expand" />
          </Link>
        )}
        <button
          type="button"
          aria-label="Đóng tin nhắn"
          onClick={closeChat}
          className={HEADER_CONTROL_CLASSES}
        >
          <Icon name="close" />
        </button>
      </header>
      <PanelContent pathname={pathname} customerId={customerId} asked={asked} />
    </section>
  );
}

// In the corner of every page. The message pages of the shop already show the same conversations.
export default function ChatBubble() {
  const pathname = usePathname();
  const { session } = useAuth();
  const { open, customerId, asked } = useChatPanel();
  const button = useRef(null);
  const wasOpen = useRef(false);
  const isShop = session?.role === "Admin";
  const buyerId = session?.role === "Customer" ? session.accountId : null;

  useEffect(() => {
    if (buyerId) resumeChat(buyerId);
  }, [buyerId]);

  // The control that closed the panel may be gone with it, so the focus goes to the button.
  useEffect(() => {
    if (wasOpen.current && !open) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (pathname === PAGE_PATH || pathname.startsWith(`${PAGE_PATH}/`)) return null;
  return (
    // globals.css hides it from guests outside the shop pages, for example beside the sign-in form.
    // The panel opens above the button, which closes it again, and stays below the fixed header.
    <div
      data-chat={session ? "member" : "guest"}
      className="[--bubble-bottom:calc(1rem+var(--storefront-nav-clearance)+var(--buy-bar-clearance))] [--bubble-size:3rem] [--panel-top:1rem] md:[--panel-top:5rem] [--panel-bottom:calc(var(--bubble-bottom)+var(--bubble-size)+0.75rem)] sm:[--bubble-size:3.5rem] 2xl:[--bubble-bottom:2rem]"
    >
      {open && (
        <ChatPanel
          pathname={pathname}
          isShop={isShop}
          accountId={session?.accountId}
          customerId={isShop ? customerId : null}
          asked={asked}
        />
      )}
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? closeChat() : openChat(customerId))}
        className="fixed right-4 bottom-(--bubble-bottom) z-20 grid size-(--bubble-size) animate-appear place-items-center rounded-full bg-primary text-white shadow-panel ring-2 ring-white hover:bg-primary-hover 2xl:right-3"
      >
        <Icon
          name={open ? "chevron" : "chat"}
          className={cn("size-6 sm:size-7", open && "rotate-90")}
        />
        <span className="sr-only">{isShop ? "Tin nhắn" : "Chat với shop"}</span>
        <ChatCount>{(count) => <CountBadge count={count} unit="tin mới" />}</ChatCount>
      </button>
    </div>
  );
}
