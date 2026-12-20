"use client";

import { useRef } from "react";
import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Pager from "@/components/common/pager";
import Button from "@/components/ui/button";
import { useMarkRead, useNotifications } from "@/features/notifications/use-notifications";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/date-time";

function listHref(unreadOnly, page = 1) {
  const query = new URLSearchParams();
  if (unreadOnly) query.set("unread", "1");
  if (page > 1) query.set("page", String(page));
  return query.size ? `/notifications?${query}` : "/notifications";
}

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

  function renderList() {
    if (query.isPending) return <LoadingState label="Đang tải thông báo..." />;
    if (!query.data) {
      return (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      );
    }
    const { items, totalPages } = query.data;
    if (!items.length) {
      return (
        <EmptyState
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
        <ul className="grid gap-3">
          {items.map((item) => (
            <li
              key={item.id}
              className={cn(
                "rounded-panel border bg-surface p-4",
                item.isRead ? "border-border" : "border-primary",
              )}
            >
              <h2 className="font-semibold wrap-break-word text-foreground">
                {!item.isRead && <span className="sr-only">Chưa đọc: </span>}
                {item.href ? (
                  <Link
                    href={item.href}
                    prefetch={false}
                    className="hover:underline"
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
                    aria-label={`Đánh dấu đã đọc: ${item.title}`}
                    disabled={markRead.isPending}
                    onClick={() => void handleRead(item.id)}
                  >
                    Đánh dấu đã đọc
                  </Button>
                )}
              </div>
            </li>
          ))}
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
      <h1
        ref={titleRef}
        tabIndex={-1}
        className="font-display text-3xl font-semibold text-primary sm:text-4xl"
      >
        Thông báo
      </h1>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3">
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
      {renderList()}
    </>
  );
}
