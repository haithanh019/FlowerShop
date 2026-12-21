"use client";

import { useState } from "react";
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
import { cn } from "@/utils/cn";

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
  const { search, sort, page: _page, ...active } = criteria;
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
      ...active,
    },
  });
  const hasActive = Object.keys(active).length > 0;
  // Only for small screens; next to the products the filters are always open.
  const [open, setOpen] = useState(hasActive);
  const items = categories.data?.items ?? [];
  const selectedIsMissing =
    active.categoryId && !items.some((category) => category.id === active.categoryId);

  function submit(values) {
    router.push(buildProductsHref("/products", { search, sort, ...values }));
  }

  return (
    <section className="rounded-control bg-surface lg:sticky lg:top-24">
      <h2 className="font-semibold text-foreground">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-12 w-full items-center gap-3 rounded-control px-4 lg:hidden"
        >
          <Icon name="filter" className="size-5 text-primary" />
          Bộ lọc
          <Icon
            name="chevron"
            className={cn(
              "ml-auto size-4 transition-[rotate] duration-(--motion-duration-normal) ease-brand",
              open ? "-rotate-90" : "rotate-90",
            )}
          />
        </button>
        <span className="hidden min-h-12 items-center gap-3 px-4 lg:flex">
          <Icon name="filter" className="size-5 text-primary" />
          Lọc sản phẩm
        </span>
      </h2>
      <form
        noValidate
        aria-label="Lọc sản phẩm"
        onSubmit={(event) => handleSubmit(submit)(event)}
        className={cn(
          "grid animate-appear items-start gap-4 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-1",
          !open && "max-lg:hidden",
        )}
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
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" {...register("inStock")} className="size-5 accent-primary" />
          Chỉ hiện sản phẩm còn hàng
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
          <Button type="submit">Áp dụng</Button>
          {hasActive && (
            <Link
              href={buildProductsHref("/products", { search, sort })}
              className="inline-flex min-h-11 items-center rounded-control px-2 text-sm font-semibold text-primary underline underline-offset-4"
            >
              Xóa bộ lọc
            </Link>
          )}
        </div>
      </form>
    </section>
  );
}
