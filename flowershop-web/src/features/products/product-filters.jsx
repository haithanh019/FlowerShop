"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import { useCategories } from "@/features/categories/use-categories";
import { buildProductsHref, productFilterSchema } from "@/features/products/product-params";
import { DEFAULT_PRODUCT_SORT } from "@/features/products/product-service";

const SORT_OPTIONS = [
  ["newest", "Mới nhất"],
  ["price-asc", "Giá thấp đến cao"],
  ["price-desc", "Giá cao đến thấp"],
  ["name-asc", "Tên A–Z"],
  ["rating-desc", "Đánh giá cao nhất"],
];

function categoryNote({ isError, isSuccess, data }) {
  if (isError) return "Không tải được danh mục.";
  if (isSuccess && data.totalCount > data.items.length) {
    return `Chỉ hiện ${data.items.length} danh mục đầu tiên.`;
  }
  return undefined;
}

export default function ProductFilters({ criteria }) {
  const router = useRouter();
  const categories = useCategories();
  const { search, page: _page, ...active } = criteria;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(productFilterSchema),
    // Follow the URL so back/forward navigation also updates the form.
    values: {
      categoryId: "",
      minPrice: "",
      maxPrice: "",
      inStock: false,
      sort: DEFAULT_PRODUCT_SORT,
      ...active,
    },
  });
  const hasActive = Object.keys(active).length > 0;
  const items = categories.data?.items ?? [];
  const selectedIsMissing =
    active.categoryId && !items.some((category) => category.id === active.categoryId);

  function submit(values) {
    router.push(buildProductsHref("/products", { search, ...values }));
  }

  return (
    <details open={hasActive} className="mb-8 rounded-panel border border-border bg-surface">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-panel px-5 font-semibold text-foreground hover:text-primary [&::-webkit-details-marker]:hidden">
        <Icon name="filter" className="size-5 text-primary" />
        Lọc và sắp xếp
      </summary>
      <form
        noValidate
        aria-label="Lọc và sắp xếp sản phẩm"
        onSubmit={(event) => handleSubmit(submit)(event)}
        className="grid items-start gap-4 border-t border-border p-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        <FormField label="Danh mục" description={categoryNote(categories)}>
          {(field) => (
            // Remount once options arrive so the native select can show the stored value.
            <Select key={String(categories.isSuccess)} {...register("categoryId")} {...field}>
              <option value="">Tất cả danh mục</option>
              {selectedIsMissing && <option value={active.categoryId}>Danh mục đã chọn</option>}
              {items.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Giá từ (₫)" error={errors.minPrice?.message}>
          {(field) => <Input {...register("minPrice")} {...field} inputMode="numeric" />}
        </FormField>
        <FormField label="Giá đến (₫)" error={errors.maxPrice?.message}>
          {(field) => <Input {...register("maxPrice")} {...field} inputMode="numeric" />}
        </FormField>
        <FormField label="Sắp xếp">
          {(field) => (
            <Select {...register("sort")} {...field}>
              {SORT_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" {...register("inStock")} className="size-5 accent-primary" />
          Chỉ hiện sản phẩm còn hàng
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
          <Button type="submit">Áp dụng</Button>
          {hasActive && (
            <Link
              href={buildProductsHref("/products", { search })}
              className="inline-flex min-h-11 items-center rounded-control px-2 text-sm font-semibold text-primary underline underline-offset-4"
            >
              Xóa bộ lọc
            </Link>
          )}
        </div>
      </form>
    </details>
  );
}
