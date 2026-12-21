"use client";

import { useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import Badge from "@/components/ui/badge";
import RowList from "@/components/ui/row-list";
import { useConversations } from "@/features/chat/use-chat";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/date-time";
import { buildListHref } from "@/utils/list-href";

const NAME_CLASSES =
  "min-w-0 text-left font-semibold wrap-anywhere text-foreground after:absolute after:inset-0";

// On its page the list keeps its place in the address. With onSelect it works inside the chat panel.
export default function ConversationList({ accountId, page = 1, selectedId, onSelect }) {
  const [panelPage, setPanelPage] = useState(1);
  const current = onSelect ? panelPage : page;
  const query = useConversations(accountId, { page: current });
  return (
    <QueryState query={query} label="Đang tải cuộc trò chuyện...">
      {({ items, totalPages }) =>
        items.length ? (
          <>
            <RowList aria-label="Cuộc trò chuyện">
              {items.map(({ customerId, name, lastMessage, unreadCount }) => (
                <li
                  key={customerId}
                  className={cn("relative grid gap-1", customerId === selectedId && "bg-blush")}
                >
                  <div className="flex items-center justify-between gap-3">
                    {onSelect ? (
                      <button
                        type="button"
                        onClick={() => onSelect(customerId)}
                        className={NAME_CLASSES}
                      >
                        {name}
                      </button>
                    ) : (
                      <Link
                        href={`/admin/messages/${customerId}`}
                        prefetch={false}
                        aria-current={customerId === selectedId ? "page" : undefined}
                        className={NAME_CLASSES}
                      >
                        {name}
                      </Link>
                    )}
                    {unreadCount > 0 && <Badge variant="primary">{unreadCount} tin mới</Badge>}
                  </div>
                  <p
                    className={cn(
                      "truncate text-sm",
                      unreadCount ? "font-medium text-foreground" : "text-muted",
                    )}
                  >
                    {lastMessage.fromShop && "Bạn: "}
                    {lastMessage.content}
                  </p>
                  <time dateTime={lastMessage.createdAt} className="text-xs text-muted">
                    {formatDateTime(lastMessage.createdAt)}
                  </time>
                </li>
              ))}
            </RowList>
            {!selectedId && (
              <Pager
                label="Phân trang cuộc trò chuyện"
                page={current}
                totalPages={totalPages}
                hrefFor={
                  onSelect
                    ? undefined
                    : (target) => buildListHref("/admin/messages", { page: target })
                }
                onPageChange={setPanelPage}
              />
            )}
          </>
        ) : (
          <EmptyState
            icon="chat"
            title="Chưa có tin nhắn"
            description="Tin nhắn của khách hàng sẽ hiện ở đây."
          />
        )
      }
    </QueryState>
  );
}
