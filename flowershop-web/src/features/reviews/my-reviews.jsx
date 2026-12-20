"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Pager from "@/components/common/pager";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { REVIEW_STATUS } from "@/constants/enums";
import ReviewForm from "@/features/reviews/review-form";
import StarRating from "@/features/reviews/star-rating";
import { useEligibleItems, useMyReviews, useRemoveReview } from "@/features/reviews/use-my-reviews";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { formatDateTime } from "@/utils/date-time";

const STATUS = {
  [REVIEW_STATUS.Published]: { label: "Đang hiển thị", variant: "success" },
  [REVIEW_STATUS.Hidden]: { label: "Cửa hàng đã ẩn", variant: "warning" },
  [REVIEW_STATUS.Deleted]: { label: "Đã xóa", variant: "neutral" },
};

function ReviewSection({ id, title, titleRef, query, page, onPageChange, empty, renderItem }) {
  function renderList() {
    if (query.isPending) return <LoadingState label="Đang tải..." />;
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
      return page > 1 ? (
        <EmptyState
          title="Trang này không còn nội dung"
          description={null}
          action={
            <Button variant="secondary" onClick={() => onPageChange(1)}>
              Về trang đầu
            </Button>
          }
        />
      ) : (
        <EmptyState {...empty} />
      );
    }
    return (
      <>
        <ul className="grid gap-4">
          {items.map((item) => (
            <li
              key={item.orderItemId}
              className="rounded-panel border border-border bg-surface p-4"
            >
              {renderItem(item)}
            </li>
          ))}
        </ul>
        <Pager
          label={`Phân trang ${title}`}
          page={page}
          totalPages={totalPages}
          onPageChange={(next) => {
            onPageChange(next);
            titleRef.current?.focus();
          }}
        />
      </>
    );
  }

  return (
    <section aria-labelledby={id} className="mt-8">
      <h2
        id={id}
        ref={titleRef}
        tabIndex={-1}
        className="mb-4 text-lg font-semibold text-foreground"
      >
        {title}
      </h2>
      {renderList()}
    </section>
  );
}

function ItemTitle({ item }) {
  return (
    <div className="min-w-0">
      <h3 className="font-semibold wrap-break-word text-foreground">{item.productName}</h3>
      <p className="mt-1 text-sm wrap-anywhere text-muted">
        Đơn{" "}
        <Link href={`/orders/${item.orderId}`} prefetch={false} className="underline">
          {item.orderCode}
        </Link>
      </p>
    </div>
  );
}

export default function MyReviews({ accountId }) {
  const [eligiblePage, setEligiblePage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const eligible = useEligibleItems(accountId, eligiblePage);
  const reviews = useMyReviews(accountId, reviewPage);
  const remove = useRemoveReview(accountId);
  const eligibleTitle = useRef(null);
  const reviewsTitle = useRef(null);
  // The order item whose form is open. It identifies both a new and an existing review.
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  const [busy, setBusy] = useState(false);
  const locked = busy || editing !== null;

  function closeForm(titleRef) {
    setEditing(null);
    titleRef.current?.focus();
  }

  function handleSaved() {
    closeForm(reviewsTitle);
    notify("success", "Đã lưu đánh giá.");
  }

  async function handleRemove() {
    setBusy(true);
    try {
      await remove.mutateAsync(removing.id);
      notify("success", "Đã xóa đánh giá.");
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
    setRemoving(null);
    reviewsTitle.current?.focus();
  }

  function renderEligible(item) {
    if (editing === item.orderItemId) {
      return (
        <ReviewForm
          accountId={accountId}
          item={item}
          onSaved={handleSaved}
          onCancel={() => closeForm(eligibleTitle)}
        />
      );
    }
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ItemTitle item={item} />
        <Button
          size="sm"
          aria-label={`Viết đánh giá ${item.productName}`}
          disabled={locked}
          onClick={() => setEditing(item.orderItemId)}
        >
          Viết đánh giá
        </Button>
      </div>
    );
  }

  function renderReview(review) {
    if (editing === review.orderItemId) {
      return (
        <ReviewForm
          accountId={accountId}
          item={review}
          review={review}
          onSaved={handleSaved}
          onCancel={() => closeForm(reviewsTitle)}
        />
      );
    }
    const { label, variant } = STATUS[review.status];
    return (
      <div className="grid gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <ItemTitle item={review} />
          <Badge variant={variant}>{label}</Badge>
        </div>
        <StarRating rating={review.rating} />
        {review.comment && (
          <p className="text-sm whitespace-pre-line wrap-break-word text-foreground">
            {review.comment}
          </p>
        )}
        {review.status === REVIEW_STATUS.Hidden && review.moderationReason && (
          <p className="rounded-control bg-warning-soft p-2 text-sm wrap-break-word text-warning">
            Lý do ẩn: {review.moderationReason}
          </p>
        )}
        <p className="text-sm text-muted">
          <time dateTime={review.createdAt}>{formatDateTime(review.createdAt)}</time>
        </p>
        {review.status !== REVIEW_STATUS.Deleted && (
          <div
            role="group"
            aria-label={`Thao tác với đánh giá ${review.productName}`}
            className="flex flex-wrap gap-2"
          >
            <Button
              size="sm"
              variant="secondary"
              disabled={locked}
              onClick={() => setEditing(review.orderItemId)}
            >
              Sửa
            </Button>
            <Button size="sm" variant="ghost" disabled={locked} onClick={() => setRemoving(review)}>
              Xóa
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <ReviewSection
        id="eligible-title"
        title="Sản phẩm chờ đánh giá"
        titleRef={eligibleTitle}
        query={eligible}
        page={eligiblePage}
        onPageChange={setEligiblePage}
        empty={{
          title: "Chưa có sản phẩm chờ đánh giá",
          description: "Bạn có thể đánh giá sau khi đơn hàng đã được giao và thanh toán.",
        }}
        renderItem={renderEligible}
      />
      <ReviewSection
        id="reviews-title"
        title="Đánh giá đã viết"
        titleRef={reviewsTitle}
        query={reviews}
        page={reviewPage}
        onPageChange={setReviewPage}
        empty={{ title: "Bạn chưa viết đánh giá nào", description: null }}
        renderItem={renderReview}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        onConfirm={() => void handleRemove()}
        title="Xóa đánh giá?"
        description={
          removing &&
          `Đánh giá ${removing.productName} sẽ bị xóa. Bạn không thể viết lại đánh giá cho lần mua này.`
        }
        confirmLabel="Xóa đánh giá"
        destructive
        busy={busy}
      />
    </>
  );
}
