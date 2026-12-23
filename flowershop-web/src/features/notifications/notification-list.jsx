"use client";

import { useRef } from "react";
import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import Button from "@/components/ui/button";
import { chipClasses } from "@/components/ui/chip";
import PageTitle from "@/components/ui/page-title";
import NotificationIcon from "@/features/notifications/notification-icon";
import { groupByOrder } from "@/features/notifications/notification-service";
import { useMarkRead, useNotifications } from "@/features/notifications/use-notifications";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/date-time";
import { buildListHref } from "@/utils/list-href";

const listHref = (unreadOnly, page) =>
  buildListHref("/notifications", { unread: unreadOnly ? "1" : undefined, page });

// older: an earlier step of the same order, below its newest one. The title says enough there.
function NotificationItem({ item, older = false, busy, onOpen, onRead }) {
  return (
    <div className={cn("group relative flex gap-4", older ? "py-1" : "py-4")}>
      {older ? (
        <span aria-hidden="true" className="grid w-10 shrink-0 justify-items-center pt-2">
          <span className={cn("size-2 rounded-full", item.isRead ? "bg-border" : "bg-primary")} />
        </span>
      ) : (
        <NotificationIcon item={item} />
      )}
      <div className="min-w-0 flex-1">
        <h2
          className={cn(
            "wrap-break-word text-foreground",
            older && "text-sm",
            item.isRead ? "font-medium" : "font-semibold",
          )}
        >
          {!item.isRead && <span className="sr-only">Chưa đọc: </span>}
          {item.href ? (
            <Link
              href={item.href}
              prefetch={false}
              className="after:absolute after:inset-0 group-hover:text-primary"
              onClick={onOpen}
            >
              {item.title}
            </Link>
          ) : (
            item.title
          )}
        </h2>
        {!older && <p className="mt-0.5 text-sm wrap-anywhere text-muted">{item.content}</p>}
        <time dateTime={item.createdAt} className="mt-1 block text-xs text-muted">
          {formatDateTime(item.createdAt)}
        </time>
      </div>
      {onRead && (
        <Button
          size="sm"
          variant="ghost"
          className="relative shrink-0 self-start max-sm:px-2!"
          aria-label={`Đánh dấu đã đọc: ${item.title}`}
          disabled={busy}
          onClick={onRead}
        >
          Đã đọc
        </Button>
      )}
    </div>
  );
}

export default function NotificationList({ accountId, page, unreadOnly }) {
  const query = useNotifications(accountId, { page, unreadOnly });
  const markRead = useMarkRead(accountId);
  const titleRef = useRef(null);

  // Marking twice changes nothing in the Backend, so a fast second click is harmless.
  // Without ids this covers every page.
  async function handleRead(ids = [undefined]) {
    try {
      for (const id of ids) await markRead.mutateAsync(id);
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    titleRef.current?.focus();
  }

  function handleOpen(item) {
    if (!item.isRead) markRead.mutate(item.id);
  }

  // One button for all the steps of an order.
  function renderGroup(group) {
    const [newest, ...older] = group;
    const unread = group.filter(({ isRead }) => !isRead).map(({ id }) => id);
    return (
      <li key={newest.id}>
        <NotificationItem
          item={newest}
          busy={markRead.isPending}
          onOpen={() => handleOpen(newest)}
          onRead={unread.length > 0 && (() => void handleRead(unread))}
        />
        {older.length > 0 && (
          <ul aria-label="Các bước trước của đơn này" className="pb-3">
            {older.map((item) => (
              <li key={item.id}>
                <NotificationItem older item={item} onOpen={() => handleOpen(item)} />
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  }

  function renderList({ items, totalPages }) {
    if (!items.length) {
      return (
        <EmptyState
          icon="bell"
          title={unreadOnly ? "Không có thông báo chưa đọc" : "Chưa có thông báo"}
          description={null}
          action={
            page > 1 && (
              <Link
                href={listHref(unreadOnly)}
                prefetch={false}
                className="font-semibold text-primary underline"
              >
                Về trang đầu
              </Link>
            )
          }
        />
      );
    }
    return (
      <>
        <ul className="mt-2 animate-appear divide-y divide-border">
          {groupByOrder(items).map(renderGroup)}
        </ul>
        <Pager
          label="Phân trang thông báo"
          page={page}
          totalPages={totalPages}
          hrefFor={(target) => listHref(unreadOnly, target)}
        />
      </>
    );
  }

  return (
    <>
      <PageTitle ref={titleRef}>Thông báo</PageTitle>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Lọc thông báo" className="flex gap-2">
          {[
            [false, "Tất cả"],
            [true, "Chưa đọc"],
          ].map(([unread, label]) => (
            <Link
              key={label}
              href={listHref(unread)}
              prefetch={false}
              aria-current={unread === unreadOnly ? "page" : undefined}
              className={chipClasses(unread === unreadOnly)}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Button
          size="sm"
          variant="ghost"
          className="max-sm:px-2!"
          disabled={markRead.isPending || !query.data?.items.some(({ isRead }) => !isRead)}
          onClick={() => void handleRead()}
        >
          Đánh dấu tất cả đã đọc
        </Button>
      </div>
      <QueryState query={query} label="Đang tải thông báo...">
        {renderList}
      </QueryState>
    </>
  );
}
