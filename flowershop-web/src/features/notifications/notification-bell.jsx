"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import EmptyState from "@/components/common/empty-state";
import QueryState from "@/components/common/query-state";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { notificationsKey } from "@/features/notifications/notification-service";
import UnreadCount from "@/features/notifications/unread-count";
import { useMarkRead, useNotifications } from "@/features/notifications/use-notifications";
import { useDismissibleDetails } from "@/hooks/use-dismissible-details";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/date-time";

function BellItem({ item, onOpen }) {
  const content = (
    <>
      <span
        className={cn(
          "mt-1.5 size-2.5 shrink-0 rounded-full",
          item.isRead ? "bg-transparent" : "bg-primary",
        )}
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block wrap-break-word text-foreground",
            item.isRead ? "font-medium" : "font-semibold",
          )}
        >
          {!item.isRead && <span className="sr-only">Chưa đọc: </span>}
          {item.title}
        </span>
        <span className="mt-0.5 line-clamp-2 wrap-anywhere text-muted">{item.content}</span>
        <time dateTime={item.createdAt} className="mt-1 block text-xs text-muted">
          {formatDateTime(item.createdAt)}
        </time>
      </span>
    </>
  );
  const classes = "flex gap-3 px-4 py-3 text-sm";
  return item.href ? (
    <Link
      href={item.href}
      prefetch={false}
      onClick={onOpen}
      className={cn(classes, "-outline-offset-2 hover:bg-background")}
    >
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  );
}

// The newest notifications right under the bell. The page with all of them stays one press away.
export default function NotificationBell({ accountId, className }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const menuRef = useDismissibleDetails();
  const query = useNotifications(accountId, { page: 1, unreadOnly: false }, { enabled: open });
  const markRead = useMarkRead(accountId);

  function handleToggle(event) {
    const isOpen = event.currentTarget.open;
    setOpen(isOpen);
    // The number and the list are read together, so that they agree.
    if (isOpen) void client.invalidateQueries({ queryKey: notificationsKey(accountId) });
  }

  function close() {
    menuRef.current.open = false;
  }

  function handleReadAll() {
    markRead.mutate(undefined, {
      onError: (error) => notify("error", getSafeErrorMessage(error)),
    });
    menuRef.current.querySelector("summary").focus();
  }

  return (
    // On a phone the panel is as wide as the header row, which is the positioned element there.
    <details ref={menuRef} onToggle={handleToggle} className="sm:relative">
      <summary
        className={cn(className, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}
      >
        <Icon name="bell" />
        <span className="sr-only">Thông báo</span>
        <UnreadCount accountId={accountId} />
      </summary>
      <section
        aria-label="Thông báo mới nhất"
        className="absolute inset-x-0 top-16 z-20 overflow-hidden rounded-control border border-border bg-surface text-foreground shadow-panel [--color-focus:var(--color-primary-hover)] sm:top-full sm:left-auto sm:mt-2 sm:w-96"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border py-1 pr-1 pl-4">
          <h2 className="font-semibold">Thông báo</h2>
          <Button
            size="sm"
            variant="ghost"
            disabled={markRead.isPending || !query.data?.items.some(({ isRead }) => !isRead)}
            onClick={handleReadAll}
          >
            Đánh dấu tất cả đã đọc
          </Button>
        </div>
        <div className="max-h-[min(26rem,55dvh)] overflow-y-auto overscroll-contain">
          <QueryState query={query} label="Đang tải thông báo...">
            {({ items }) =>
              items.length ? (
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <li key={item.id}>
                      <BellItem
                        item={item}
                        onOpen={() => {
                          if (!item.isRead) markRead.mutate(item.id);
                          close();
                        }}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="bell" title="Chưa có thông báo" description={null} />
              )
            }
          </QueryState>
        </div>
        <Link
          href="/notifications"
          prefetch={false}
          onClick={close}
          className="flex min-h-11 items-center justify-center border-t border-border text-sm font-semibold text-primary -outline-offset-2 hover:bg-blush"
        >
          Xem tất cả thông báo
        </Link>
      </section>
    </details>
  );
}
