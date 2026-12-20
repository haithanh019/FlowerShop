"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Textarea from "@/components/ui/textarea";
import { reviewSchema } from "@/features/reviews/review.schema";
import { useSaveReview } from "@/features/reviews/use-my-reviews";
import { setFormErrors } from "@/lib/ui/form-errors";

const STARS = [5, 4, 3, 2, 1];

// Without a review this writes a new one for the purchased item.
export default function ReviewForm({ accountId, item, review, onSaved, onCancel }) {
  const { mutateAsync } = useSaveReview(accountId);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: review ? String(review.rating) : "", comment: review?.comment ?? "" },
  });

  useEffect(() => {
    setFocus("rating");
  }, [setFocus]);

  async function submit(values) {
    if (isSubmitting) return;
    try {
      await mutateAsync({ reviewId: review?.id, orderItemId: item.orderItemId, values });
    } catch (error) {
      setFormErrors(setError, error, ["rating", "comment"]);
      return;
    }
    onSaved();
  }

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset disabled={isSubmitting} className="grid min-w-0 gap-5">
        <legend className="mb-4 font-semibold wrap-break-word text-foreground">
          {review ? "Sửa đánh giá" : "Đánh giá"} {item.productName}
        </legend>
        <div
          role="radiogroup"
          aria-label="Số sao"
          aria-describedby={errors.rating && "review-rating-error"}
          className="flex flex-wrap gap-2"
        >
          {STARS.map((star) => (
            <label
              key={star}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-border px-3 text-sm has-checked:border-primary has-checked:bg-background"
            >
              <input
                {...register("rating")}
                type="radio"
                value={star}
                className="size-4 accent-primary"
              />
              {star} sao
            </label>
          ))}
        </div>
        {errors.rating && (
          <p id="review-rating-error" role="alert" className="text-sm text-danger">
            {errors.rating.message}
          </p>
        )}
        <FormField label="Nhận xét" description="Không bắt buộc." error={errors.comment?.message}>
          {(field) => <Textarea {...register("comment")} {...field} />}
        </FormField>
        {errors.root?.server && (
          <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm text-danger">
            {errors.root.server.message}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={isSubmitting}>
            {review ? "Lưu đánh giá" : "Gửi đánh giá"}
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            Hủy
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
