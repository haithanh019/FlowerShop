"use client";

import { useRef } from "react";
import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import PageTitle from "@/components/ui/page-title";
import RowList from "@/components/ui/row-list";
import { useMarkRead, useNotifications } from "@/features/notifications/use-notifications";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/date-time";
import { buildListHref } from "@/utils/list-href";

const listHref = (unreadOnly, page) =>
  buildListHref("/notifications", { unread: unreadOnly ? "1" : undefined, page });

export default function NotificationList({ accountId, page, unreadOnly }) {
  const query = useNotifications(accountId, { page, unreadOnly });
  const markRead = useMarkRead(accountId);
  const titleRef = useRef(null);

  // Marking twice changes nothing in the Backend, so a fast second click is harmless.
  async function handleRead(id) {
    try {
      await markRead.mutateAsync(id);
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    titleRef.current?.focus();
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
        <RowList>
          {items.map((item) => (
            <li key={item.id} className="relative flex gap-4 hover:bg-background">
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-full",
                  item.isRead ? "bg-background text-muted" : "bg-primary text-on-primary",
                )}
              >
                <Icon name="bell" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold wrap-break-word text-foreground">
                  {!item.isRead && <span className="sr-only">Chưa đọc: </span>}
                  {item.href ? (
                    <Link
                      href={item.href}
                      prefetch={false}
                      className="after:absolute after:inset-0 hover:underline"
                      onClick={() => {
                        if (!item.isRead) markRead.mutate(item.id);
                      }}
                    >
                      {item.title}
                    </Link>
                  ) : (
                    item.title
                  )}
                </h2>
                <p className="mt-1 text-sm wrap-anywhere text-muted">{item.content}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
                  <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
                  {!item.isRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="relative max-sm:-ml-4 sm:-mr-4"
                      aria-label={`Đánh dấu đã đọc: ${item.title}`}
                      disabled={markRead.isPending}
                      onClick={() => void handleRead(item.id)}
                    >
                      Đánh dấu đã đọc
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </RowList>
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
      <PageTitle ref={titleRef} className="px-2 sm:px-0">
        Thông báo
      </PageTitle>
      <div className="my-3 flex flex-wrap items-center justify-between gap-3 rounded-control bg-surface px-4 py-2 sm:my-4 sm:px-6">
        <nav aria-label="Lọc thông báo" className="flex gap-4 text-sm font-semibold">
          {[
            [false, "Tất cả"],
            [true, "Chưa đọc"],
          ].map(([unread, label]) => (
            <Link
              key={label}
              href={listHref(unread)}
              prefetch={false}
              aria-current={unread === unreadOnly ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center border-b-2",
                unread === unreadOnly
                  ? "border-primary text-primary"
                  : "border-transparent text-muted",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Button
          size="sm"
          variant="secondary"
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
