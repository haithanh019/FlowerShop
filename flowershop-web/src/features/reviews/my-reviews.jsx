"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import ConfirmAction from "@/components/common/confirm-action";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import SectionTitle from "@/components/ui/section-title";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import { REVIEW_STATUS } from "@/constants/enums";
import ProductPhoto from "@/features/products/product-photo";
import ReviewForm from "@/features/reviews/review-form";
import StarRating from "@/features/reviews/star-rating";
import { useEligibleItems, useMyReviews, useRemoveReview } from "@/features/reviews/use-my-reviews";
import { notify } from "@/lib/ui/notify";
import { formatDateTime } from "@/utils/date-time";
import { shortenOrderCodes } from "@/utils/order-code";

const STATUS = {
  [REVIEW_STATUS.Published]: { label: "Đang hiển thị", variant: "success" },
  [REVIEW_STATUS.Hidden]: { label: "Cửa hàng đã ẩn", variant: "warning" },
  [REVIEW_STATUS.Deleted]: { label: "Đã xóa", variant: "neutral" },
};

function ReviewSection({ id, title, titleRef, query, page, onPageChange, empty, renderItem }) {
  function renderList({ items, totalPages }) {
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
        <EmptyState icon="star" {...empty} />
      );
    }
    return (
      <>
        <ul className="animate-appear divide-y divide-border">
          {items.map((item) => (
            <li key={item.orderItemId} className="py-4">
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
    <section aria-labelledby={id} className="mt-6 sm:mt-8">
      <SectionTitle id={id} ref={titleRef} className="mb-1">
        {title}
      </SectionTitle>
      <QueryState query={query} label="Đang tải...">
        {renderList}
      </QueryState>
    </section>
  );
}

function ItemTitle({ item }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <div className="w-14 shrink-0">
        <ProductPhoto productId={item.productId} sizes="5rem" />
      </div>
      <div className="min-w-0">
        <h3 className="font-semibold wrap-break-word text-foreground">{item.productName}</h3>
        <p className="mt-1 text-sm wrap-anywhere text-muted">
          Đơn{" "}
          <Link href={`/orders/${item.orderId}`} prefetch={false} className="underline">
            {shortenOrderCodes(item.orderCode)}
          </Link>
        </p>
      </div>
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
  const locked = editing !== null;

  function closeForm(titleRef) {
    setEditing(null);
    titleRef.current?.focus();
  }

  function handleSaved() {
    closeForm(reviewsTitle);
    notify("success", "Đã lưu đánh giá.");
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
            <ConfirmAction
              label="Xóa"
              variant="danger"
              size="sm"
              disabled={locked}
              title="Xóa đánh giá?"
              description={`Đánh giá ${review.productName} sẽ bị xóa. Bạn không thể viết lại đánh giá cho lần mua này.`}
              confirmLabel="Xóa đánh giá"
              successMessage="Đã xóa đánh giá."
              onConfirm={() => remove.mutateAsync(review.id)}
              onDone={() => reviewsTitle.current?.focus()}
            />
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
    </>
  );
}
