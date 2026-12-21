"use client";

import { useState } from "react";
import Link from "next/link";
import ConfirmAction from "@/components/common/confirm-action";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import EnumOptions from "@/components/forms/enum-options";
import FilterForm from "@/components/forms/filter-form";
import FormField from "@/components/forms/form-field";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import RowList from "@/components/ui/row-list";
import Select from "@/components/ui/select";
import { getEnumLabel } from "@/constants/enum-labels";
import { REVIEW_STATUS } from "@/constants/enums";
import HideReviewForm from "@/features/admin-reviews/hide-review-form";
import { useAdminReviews, useModerateReview } from "@/features/admin-reviews/use-admin-reviews";
import StarRating from "@/features/reviews/star-rating";
import { notify } from "@/lib/ui/notify";
import { formatDateTime } from "@/utils/date-time";
import { buildListHref } from "@/utils/list-href";
import { shortenOrderCodes } from "@/utils/order-code";

const PATH = "/admin/reviews";
const VARIANTS = {
  [REVIEW_STATUS.Published]: "success",
  [REVIEW_STATUS.Hidden]: "warning",
  [REVIEW_STATUS.Deleted]: "neutral",
};

export default function AdminReviewList({ accountId, page, ...filters }) {
  const query = useAdminReviews(accountId, { ...filters, page });
  const { mutateAsync } = useModerateReview(accountId);
  const [hiding, setHiding] = useState(null);

  async function handleHide(reviewId, moderationReason) {
    await mutateAsync({ reviewId, status: REVIEW_STATUS.Hidden, moderationReason });
    setHiding(null);
    notify("success", "Đã ẩn đánh giá.");
  }

  function renderActions({ id, status, productName }) {
    if (status === REVIEW_STATUS.Hidden) {
      return (
        <ConfirmAction
          label="Hiển thị lại"
          ariaLabel={`Hiển thị lại đánh giá ${productName}`}
          variant="secondary"
          size="sm"
          title="Hiển thị lại đánh giá?"
          description="Đánh giá xuất hiện trên trang sản phẩm và được tính vào điểm trung bình."
          successMessage="Đã hiển thị lại đánh giá."
          onConfirm={() => mutateAsync({ reviewId: id, status: REVIEW_STATUS.Published })}
        />
      );
    }
    if (status !== REVIEW_STATUS.Published) return null;
    return hiding === id ? (
      <HideReviewForm
        onSubmit={(reason) => handleHide(id, reason)}
        onCancel={() => setHiding(null)}
      />
    ) : (
      <Button
        size="sm"
        variant="secondary"
        aria-label={`Ẩn đánh giá ${productName}`}
        onClick={() => setHiding(id)}
      >
        Ẩn
      </Button>
    );
  }

  return (
    <>
      <FilterForm path={PATH} filters={filters}>
        <FormField label="Trạng thái">
          {(field) => (
            <Select name="status" defaultValue={filters.status ?? ""} {...field}>
              <option value="">Tất cả</option>
              <EnumOptions name="ReviewStatus" />
            </Select>
          )}
        </FormField>
        <FormField label="Số sao">
          {(field) => (
            <Select name="rating" defaultValue={filters.rating ?? ""} {...field}>
              <option value="">Tất cả</option>
              {[5, 4, 3, 2, 1].map((star) => (
                <option key={star} value={star}>
                  {star} sao
                </option>
              ))}
            </Select>
          )}
        </FormField>
      </FilterForm>
      <QueryState query={query} label="Đang tải đánh giá...">
        {({ items, totalPages }) =>
          items.length ? (
            <>
              <RowList>
                {items.map((review) => (
                  <li key={review.id} className="grid gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="min-w-0 font-semibold wrap-break-word text-foreground">
                        {review.productName}
                      </h2>
                      <Badge variant={VARIANTS[review.status]}>
                        {getEnumLabel("ReviewStatus", review.status)}
                      </Badge>
                    </div>
                    <StarRating rating={review.rating} />
                    <p className="text-sm whitespace-pre-line wrap-break-word text-foreground">
                      {review.comment ?? "Không có nhận xét."}
                    </p>
                    {review.moderationReason && (
                      <p className="text-sm wrap-break-word text-warning">
                        Lý do ẩn: {review.moderationReason}
                      </p>
                    )}
                    <p className="text-sm wrap-anywhere text-muted">
                      {formatDateTime(review.createdAt)} · Đơn{" "}
                      <Link
                        href={`/admin/orders/${review.orderId}`}
                        prefetch={false}
                        className="underline"
                      >
                        {shortenOrderCodes(review.orderCode)}
                      </Link>
                    </p>
                    <div>{renderActions(review)}</div>
                  </li>
                ))}
              </RowList>
              <Pager
                label="Phân trang đánh giá"
                page={page}
                totalPages={totalPages}
                hrefFor={(target) => buildListHref(PATH, { ...filters, page: target })}
              />
            </>
          ) : (
            <EmptyState title="Không có đánh giá phù hợp" description={null} />
          )
        }
      </QueryState>
    </>
  );
}
