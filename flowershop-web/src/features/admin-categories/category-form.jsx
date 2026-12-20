"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import NameSlugFields from "@/components/forms/name-slug-fields";
import Button from "@/components/ui/button";
import Textarea from "@/components/ui/textarea";
import { setFormErrors } from "@/lib/ui/form-errors";
import { blankToNull, requiredText, slugText } from "@/lib/ui/form-fields";

// Same limits as CategoryUpsertDto.
const schema = z.object({
  name: requiredText(150, "Vui lòng nhập tên danh mục."),
  slug: slugText(180),
  description: blankToNull(1000, "Mô tả không được vượt quá 1000 ký tự."),
});

export default function CategoryForm({ category, onSubmit, onCancel }) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      slug: category?.slug ?? "",
      description: category?.description ?? "",
    },
  });
  const { register, handleSubmit, setError, setFocus, formState } = form;
  const { errors, isSubmitting } = formState;

  useEffect(() => {
    setFocus("name");
  }, [setFocus]);

  async function submit(values) {
    if (isSubmitting) return;
    try {
      await onSubmit(values);
    } catch (error) {
      setFormErrors(setError, error, Object.keys(schema.shape));
    }
  }

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset disabled={isSubmitting} className="grid min-w-0 items-start gap-5 sm:grid-cols-2">
        <legend className="mb-4 font-semibold wrap-break-word text-foreground">
          {category ? `Sửa ${category.name}` : "Danh mục mới"}
        </legend>
        <NameSlugFields form={form} nameLabel="Tên danh mục" path="/categories" />
        <FormField label="Mô tả" error={errors.description?.message} className="sm:col-span-2">
          {(field) => <Textarea {...register("description")} {...field} rows={3} />}
        </FormField>
        <div className="grid gap-4 sm:col-span-2">
          <FormError error={errors.root?.server} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" loading={isSubmitting}>
              Lưu danh mục
            </Button>
            <Button variant="secondary" onClick={onCancel}>
              Hủy
            </Button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
