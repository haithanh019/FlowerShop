"use client";

import { useEffect, useRef } from "react";
import QueryState from "@/components/common/query-state";
import Button from "@/components/ui/button";
import { readDraft, saveDraft } from "@/features/chat/chat-panel-state";
import MessageForm from "@/features/chat/message-form";
import { useMarkMessagesRead, useMessages, useSendMessage } from "@/features/chat/use-chat";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/date-time";

// Oldest first. A message that arrives between two page requests can be in both pages.
function listMessages(data) {
  const items = data?.pages.flatMap((page) => page.items) ?? [];
  return [...new Map(items.map((item) => [item.id, item])).values()].reverse();
}

// With a customerId, the shop answers that customer; otherwise the customer writes to the shop.
// fill takes the height of a flex parent instead of its own. A new draftVersion reads the draft again.
export default function ChatThread({ accountId, customerId, fill = false, draftVersion }) {
  const isShop = Boolean(customerId);
  const query = useMessages(accountId, customerId);
  const send = useSendMessage(accountId);
  const { mutate: markRead } = useMarkMessagesRead(accountId);
  const scroller = useRef(null);
  const messages = listMessages(query.data);
  const newestUnread = messages.findLast((item) => item.fromShop !== isShop && !item.isRead)?.id;

  useEffect(() => {
    if (newestUnread) markRead(customerId);
  }, [newestUnread, customerId, markRead]);

  async function handleSend(content) {
    await send.mutateAsync({ customerId, content });
    if (scroller.current) scroller.current.scrollTop = 0;
  }

  return (
    <div
      className={cn("min-w-0 rounded-control bg-surface", fill && "flex min-h-0 flex-1 flex-col")}
    >
      {/* The reversed column keeps the newest message in view while messages are added. */}
      <div
        ref={scroller}
        tabIndex={0}
        role="log"
        aria-label="Tin nhắn"
        className={cn(
          "flex flex-col-reverse overflow-y-auto p-3 sm:p-4",
          fill ? "min-h-0 flex-1" : "h-[min(60dvh,36rem)]",
        )}
      >
        <div className="grid gap-3">
          <QueryState query={query} label="Đang tải tin nhắn...">
            {() => (
              <>
                {query.hasNextPage && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="justify-self-center"
                    loading={query.isFetchingNextPage}
                    onClick={() => void query.fetchNextPage()}
                  >
                    Xem tin nhắn cũ hơn
                  </Button>
                )}
                {messages.length ? (
                  <ol className="grid gap-3">
                    {messages.map((item) => {
                      const mine = item.fromShop === isShop;
                      return (
                        <li
                          key={item.id}
                          className={cn(
                            "max-w-[85%] animate-appear rounded-panel px-4 py-2 sm:max-w-[70%]",
                            mine
                              ? "justify-self-end bg-primary text-on-primary"
                              : "justify-self-start bg-blush text-foreground",
                          )}
                        >
                          <span className="sr-only">
                            {mine ? "Bạn" : isShop ? "Khách hàng" : "Cửa hàng"}:{" "}
                          </span>
                          <p className="text-sm wrap-anywhere whitespace-pre-line">
                            {item.content}
                          </p>
                          <time
                            dateTime={item.createdAt}
                            className={cn(
                              "mt-1 block text-xs",
                              mine ? "text-on-primary/80" : "text-muted",
                            )}
                          >
                            {formatDateTime(item.createdAt)}
                          </time>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="py-10 text-center text-sm text-muted">
                    {isShop
                      ? "Chưa có tin nhắn với khách hàng này."
                      : "Hãy gửi câu hỏi đầu tiên cho cửa hàng."}
                  </p>
                )}
              </>
            )}
          </QueryState>
        </div>
      </div>
      <MessageForm
        key={draftVersion}
        onSend={handleSend}
        draft={readDraft(accountId, customerId)}
        onDraft={(text) => saveDraft(accountId, customerId, text)}
      />
    </div>
  );
}
