"use client";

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

export default function ConversationList({ accountId, page = 1, selectedId }) {
  const query = useConversations(accountId, { page });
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
                    <Link
                      href={`/admin/messages/${customerId}`}
                      prefetch={false}
                      aria-current={customerId === selectedId ? "page" : undefined}
                      className="min-w-0 font-semibold wrap-anywhere text-foreground after:absolute after:inset-0"
                    >
                      {name}
                    </Link>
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
                page={page}
                totalPages={totalPages}
                hrefFor={(target) => buildListHref("/admin/messages", { page: target })}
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
