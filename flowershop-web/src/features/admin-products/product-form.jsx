"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import NameSlugFields from "@/components/forms/name-slug-fields";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Textarea from "@/components/ui/textarea";
import {
  getProductSchema,
  PRODUCT_FIELDS,
  toProductFormValues,
} from "@/features/admin-products/product.schema";
import { useSaveProduct } from "@/features/admin-products/use-admin-products";
import { useAllCategories } from "@/features/categories/use-categories";
import { setFormErrors } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";

export default function ProductForm({ accountId, product, onSaved, children }) {
  const { mutateAsync } = useSaveProduct(accountId);
  const categories = useAllCategories();
  const form = useForm({
    resolver: zodResolver(getProductSchema(product)),
    defaultValues: toProductFormValues(product),
  });
  const { register, handleSubmit, setError, formState } = form;
  const { errors, isSubmitting } = formState;

  async function submit(values) {
    if (isSubmitting) return;
    let id;
    try {
      id = await mutateAsync({ id: product?.id, values });
    } catch (error) {
      setFormErrors(setError, error, PRODUCT_FIELDS);
      return;
    }
    notify("success", "Đã lưu sản phẩm.");
    await onSaved?.(id);
  }

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset
        disabled={isSubmitting}
        className="grid min-w-0 items-start gap-5 rounded-panel border border-border bg-surface p-4 sm:grid-cols-2 sm:p-6"
      >
        <legend className="sr-only">Thông tin sản phẩm</legend>
        <NameSlugFields form={form} nameLabel="Tên sản phẩm" path="/products" />
        <FormField label="Giá bán (₫)" required error={errors.price?.message}>
          {(field) => <Input {...register("price")} {...field} inputMode="decimal" />}
        </FormField>
        <FormField
          label="Danh mục"
          required
          description={categories.isError ? "Không tải được danh mục." : undefined}
          error={errors.categoryId?.message}
        >
          {(field) => (
            // Remount once options arrive so the native select can show the stored value.
            <Select key={String(categories.isSuccess)} {...register("categoryId")} {...field}>
              <option value="">Chọn danh mục</option>
              {categories.data?.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        {!product && (
          <FormField
            label="Tồn kho ban đầu"
            description="Để trống nếu chưa có hàng."
            error={errors.stockQuantity?.message}
          >
            {(field) => <Input {...register("stockQuantity")} {...field} inputMode="numeric" />}
          </FormField>
        )}
        {children}
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold sm:col-span-2">
          <input type="checkbox" {...register("isActive")} className="size-5 accent-primary" />
          Đang bán (khách hàng nhìn thấy sản phẩm)
        </label>
        <FormField label="Mô tả" error={errors.description?.message} className="sm:col-span-2">
          {(field) => <Textarea {...register("description")} {...field} rows={6} />}
        </FormField>
        <div className="grid justify-items-start gap-4 sm:col-span-2">
          <FormError error={errors.root?.server} />
          <Button type="submit" loading={isSubmitting}>
            Lưu sản phẩm
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
