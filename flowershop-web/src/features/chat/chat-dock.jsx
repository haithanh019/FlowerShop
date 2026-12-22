"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import Icon from "@/components/ui/icon";
import {
  CHAT_PAGE_PATH,
  closeChat,
  keepChatForSignIn,
  openChat,
  resumeChat,
  useChatPanel,
} from "@/features/chat/chat-panel-state";
import ChatButton from "@/features/chat/chat-button";
import ChatThread from "@/features/chat/chat-thread";
import ConversationList from "@/features/chat/conversation-list";
import { useConversations } from "@/features/chat/use-chat";
import { useAuth } from "@/providers/auth-provider";
import { isActivePath } from "@/utils/navigation";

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

  // Closing gives the focus back to what opened the chat, or to the chat button when that is gone.
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      opener.focus();
      if (document.activeElement !== document.body) return;
      document.querySelectorAll("[data-chat-button]").forEach((button) => button.focus());
    };
  }, []);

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
      // Below the fixed header and above the bar on phones; globals.css knows both heights.
      className="fixed right-4 bottom-(--panel-bottom) z-40 flex h-[min(36rem,calc(100dvh-var(--panel-bottom)-var(--notice-top)))] w-96 flex-col overflow-hidden rounded-panel border border-border bg-surface shadow-panel transition-[opacity,translate] duration-(--motion-duration-normal) ease-brand outline-none max-sm:inset-x-2 max-sm:w-auto 2xl:right-3 starting:translate-y-4 starting:opacity-0"
    >
      <div className="flex items-center gap-1 bg-primary py-1 pr-1 pl-4 text-white [--color-focus:var(--color-white)]">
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
            "Nhắn tiệm"
          ) : customerId ? (
            <CustomerName accountId={accountId} customerId={customerId} />
          ) : (
            "Tin nhắn"
          )}
        </h2>
        {isShop && (
          <Link
            href={customerId ? `${CHAT_PAGE_PATH}/${customerId}` : CHAT_PAGE_PATH}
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
      </div>
      <PanelContent pathname={pathname} customerId={customerId} asked={asked} />
    </section>
  );
}

// Once in the root layout, so that the chat stays open from page to page. The button stays in the
// corner below the open chat and closes it again. Phones have the button in the bar at the bottom.
export default function ChatDock() {
  const pathname = usePathname();
  const { session } = useAuth();
  const { open, customerId, asked } = useChatPanel();
  const isShop = session?.role === "Admin";
  const buyerId = session?.role === "Customer" ? session.accountId : null;

  useEffect(() => {
    if (buyerId) resumeChat(buyerId);
  }, [buyerId]);

  if (isActivePath(pathname, CHAT_PAGE_PATH)) return null;
  return (
    <div
      data-chat={session ? "member" : "guest"}
      className="[--bubble-bottom:1rem] [--panel-bottom:calc(0.5rem+var(--storefront-nav-clearance))] md:[--panel-bottom:calc(var(--bubble-bottom)+4.25rem)] 2xl:[--bubble-bottom:2rem]"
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
      <ChatButton
        className="fixed right-4 bottom-(--bubble-bottom) z-20 grid size-14 animate-appear place-items-center rounded-full bg-primary text-white shadow-panel ring-2 ring-white hover:bg-primary-hover max-md:hidden 2xl:right-3"
        labelClassName="sr-only"
        iconClassName="size-7"
      />
    </div>
  );
}
