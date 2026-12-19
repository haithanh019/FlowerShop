"use client";

import { useRef, useState } from "react";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import { DISPLAY } from "@/constants/display";
import { useProductReviews, useReviewSummary } from "@/features/reviews/use-reviews";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/date-time";

// Each row doubles as a filter for the list below.
function ReviewSummary({ productId, rating, onRatingChange }) {
  const query = useReviewSummary(productId);

  if (query.isPending) return <LoadingState label="Đang tải tổng hợp đánh giá..." />;

  if (query.isError) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-muted">
          Không tải được tổng hợp đánh giá.
        </p>
        <Button
          variant="secondary"
          size="sm"
          loading={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Tải lại tổng hợp
        </Button>
      </div>
    );
  }

  const { averageRating, reviewCount, stars } = query.data;
  if (reviewCount === 0) return null;

  return (
    <div className="grid gap-4 rounded-panel border border-border bg-surface p-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8 sm:p-6">
      <div className="text-center">
        <p className="text-4xl font-semibold text-primary">
          {averageRating.toLocaleString(DISPLAY.locale)}
          <span className="text-lg text-muted">/5</span>
        </p>
        <p className="mt-1 text-sm text-muted">{reviewCount} đánh giá</p>
      </div>
      <ul aria-label="Lọc theo số sao" className="grid min-w-0">
        {stars.map(({ star, count }) => (
          <li key={star}>
            <button
              type="button"
              aria-label={`${star} sao: ${count} đánh giá`}
              aria-pressed={rating === star}
              disabled={count === 0}
              onClick={() => onRatingChange(rating === star ? null : star)}
              className={cn(
                "flex min-h-11 w-full items-center gap-3 rounded-control px-2 text-sm text-foreground enabled:hover:bg-background disabled:text-muted",
                rating === star && "bg-background font-semibold",
              )}
            >
              <span className="w-12 shrink-0 text-left">{star} sao</span>
              <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-border">
                <span
                  className="block h-full bg-primary"
                  style={{ width: `${(count / reviewCount) * 100}%` }}
                />
              </span>
              <span className="w-10 shrink-0 text-right">{count}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReviewItem({ review }) {
  return (
    <li className="min-w-0 rounded-panel border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-semibold text-foreground">Khách hàng</p>
        <p className="text-muted">
          <time dateTime={review.createdAt}>{formatDateTime(review.createdAt)}</time>
          {review.updatedAt && " · Đã chỉnh sửa"}
        </p>
      </div>
      <p className="mt-1 text-sm text-primary">
        <span aria-hidden="true">{"★".repeat(review.rating) + "☆".repeat(5 - review.rating)}</span>
        <span className="sr-only">{review.rating}/5 sao</span>
      </p>
      {review.comment?.trim() && (
        <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-foreground wrap-break-word">
          {review.comment}
        </p>
      )}
    </li>
  );
}

function ReviewList({ productId, rating, page, onPageChange }) {
  const query = useProductReviews(productId, { page, rating });

  if (query.isPending) return <LoadingState label="Đang tải đánh giá..." />;

  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  const { items, totalPages } = query.data;
  if (items.length === 0) {
    return (
      <EmptyState
        title={page > 1 ? "Trang này không có đánh giá" : "Chưa có đánh giá nào"}
        description={
          page > 1
            ? "Danh sách đánh giá có thể đã thay đổi."
            : "Đánh giá của khách đã mua hàng sẽ hiển thị tại đây."
        }
        action={
          page > 1 && (
            <Button variant="secondary" onClick={() => onPageChange(1)}>
              Về trang đầu
            </Button>
          )
        }
      />
    );
  }

  return (
    <>
      <ul aria-label="Danh sách đánh giá" className="grid gap-3">
        {items.map((review) => (
          <ReviewItem key={review.id} review={review} />
        ))}
      </ul>
      {totalPages > 1 && (
        <nav
          aria-label="Phân trang đánh giá"
          className="mt-6 flex flex-wrap items-center justify-center gap-3"
        >
          {page > 1 && (
            <Button variant="secondary" onClick={() => onPageChange(page - 1)}>
              Trang trước
            </Button>
          )}
          <span className="text-sm text-muted">
            Trang {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Button variant="secondary" onClick={() => onPageChange(page + 1)}>
              Trang tiếp theo
            </Button>
          )}
        </nav>
      )}
    </>
  );
}

export default function ProductReviews({ productId }) {
  const [{ rating, page }, setView] = useState({ rating: null, page: 1 });
  const listTitle = useRef(null);

  function changePage(next) {
    setView({ rating, page: next });
    // The pressed button disappears with the old page, so move focus to the top of the list.
    listTitle.current?.focus();
  }

  return (
    <section aria-labelledby="product-reviews-title" className="mt-12">
      <h2
        id="product-reviews-title"
        className="font-display text-2xl font-semibold text-primary sm:text-3xl"
      >
        Đánh giá sản phẩm
      </h2>
      <div className="mt-6">
        <ReviewSummary
          productId={productId}
          rating={rating}
          onRatingChange={(next) => setView({ rating: next, page: 1 })}
        />
      </div>
      <h3
        ref={listTitle}
        tabIndex={-1}
        className="mt-6 mb-3 scroll-mt-4 font-semibold text-foreground"
      >
        {rating === null ? "Tất cả đánh giá" : `Đánh giá ${rating} sao`}
      </h3>
      <ReviewList productId={productId} rating={rating} page={page} onPageChange={changePage} />
    </section>
  );
}
