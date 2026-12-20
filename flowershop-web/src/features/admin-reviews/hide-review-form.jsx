"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Textarea from "@/components/ui/textarea";
import { setFormErrors } from "@/lib/ui/form-errors";

// Same limits as ReviewInputPolicy.ValidateModeration.
const schema = z.object({
  moderationReason: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập lý do ẩn.")
    .max(500, "Lý do không được vượt quá 500 ký tự."),
});

export default function HideReviewForm({ onSubmit, onCancel }) {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { moderationReason: "" } });

  useEffect(() => {
    setFocus("moderationReason");
  }, [setFocus]);

  async function submit({ moderationReason }) {
    if (isSubmitting) return;
    try {
      await onSubmit(moderationReason);
    } catch (error) {
      setFormErrors(setError, error, ["moderationReason"]);
    }
  }

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset disabled={isSubmitting} className="grid min-w-0 gap-4">
        <legend className="sr-only">Ẩn đánh giá</legend>
        <FormField
          label="Lý do ẩn"
          required
          description="Khách hàng đã viết đánh giá sẽ thấy lý do này."
          error={errors.moderationReason?.message}
        >
          {(field) => <Textarea {...register("moderationReason")} {...field} rows={2} />}
        </FormField>
        <FormError error={errors.root?.server} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="sm" loading={isSubmitting}>
            Ẩn đánh giá
          </Button>
          <Button size="sm" variant="secondary" onClick={onCancel}>
            Hủy
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
