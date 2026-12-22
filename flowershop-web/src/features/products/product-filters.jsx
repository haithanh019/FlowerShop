"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import { chipClasses } from "@/components/ui/chip";
import Icon from "@/components/ui/icon";
import Input from "@/components/ui/input";
import { useCategories } from "@/features/categories/use-categories";
import { buildProductsHref, productPriceSchema } from "@/features/products/product-params";
import ProductSort from "@/features/products/product-sort";
import { useProducts } from "@/features/products/use-products";
import { cn } from "@/utils/cn";
import { formatCurrency } from "@/utils/currency";

const PRICE_RANGES = [
  [undefined, "300000"],
  ["300000", "500000"],
  ["500000", "1000000"],
  ["1000000", undefined],
];
const GROUP_CLASSES = "flex flex-wrap items-center gap-2";

function priceLabel(min, max) {
  if (!min) return `Dưới ${formatCurrency(Number(max))}`;
  if (!max) return `Từ ${formatCurrency(Number(min))}`;
  return `${formatCurrency(Number(min))} – ${formatCurrency(Number(max))}`;
}

function Chip({ href, active, children }) {
  return (
    <Link
      href={href}
      prefetch={false}
      scroll={false}
      aria-current={active ? "true" : undefined}
      className={chipClasses(active)}
    >
      {children}
    </Link>
  );
}

// A category without products leads nowhere, so it is left out unless it is the chosen one.
function CategoryChip({ category, active, href }) {
  const { data } = useProducts({ categoryId: category.id, pageSize: 1 });
  if (!active && !data?.items.length) return null;
  return (
    <Chip href={href} active={active}>
      {category.name}
    </Chip>
  );
}

function PriceForm({ minPrice = "", maxPrice = "", onSubmit }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(productPriceSchema),
    // Follow the URL, so chips and back/forward navigation also update the fields.
    values: { minPrice, maxPrice },
  });
  return (
    <form
      noValidate
      aria-label="Khoảng giá khác"
      onSubmit={(event) => handleSubmit(onSubmit)(event)}
      className="flex items-start gap-2 max-sm:w-full"
    >
      {[
        ["minPrice", "Giá từ (₫)", "Giá từ"],
        ["maxPrice", "Giá đến (₫)", "đến"],
      ].map(([name, label, placeholder]) => (
        <FormField
          key={name}
          label={label}
          hideLabel
          error={errors[name]?.message}
          className="flex-1 sm:w-32"
        >
          {(field) => (
            <Input
              {...register(name)}
              {...field}
              inputMode="numeric"
              placeholder={placeholder}
              className="rounded-full!"
            />
          )}
        </FormField>
      ))}
      <Button type="submit" variant="secondary">
        Áp dụng
      </Button>
    </form>
  );
}

// One tap applies a choice, and a second tap takes it back. The heading of the page is given as
// children, so that the order stands beside it on wide screens.
export default function ProductFilters({ criteria, children }) {
  const router = useRouter();
  const categories = useCategories();
  // Only for small screens; on wider ones the filters are always open.
  const [open, setOpen] = useState(false);
  const { search, sort, page: _page, ...active } = criteria;
  const { categoryId, minPrice, maxPrice, inStock } = active;
  const count = [categoryId, minPrice ?? maxPrice, inStock].filter(Boolean).length;
  const items = categories.data?.items ?? [];
  const href = (change) => buildProductsHref("/products", { search, sort, ...active, ...change });
  const isPriceRange = ([min, max]) => min === minPrice && max === maxPrice;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <header className="min-w-0 max-lg:w-full lg:flex-1">{children}</header>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-control-border px-4 text-sm font-semibold text-foreground lg:hidden"
      >
        <Icon name="filter" className="size-5 text-primary" />
        Bộ lọc{" "}
        {count > 0 && (
          <span className="grid size-5 place-items-center rounded-full bg-primary text-xs text-on-primary">
            {count}
          </span>
        )}
      </button>
      <ProductSort criteria={criteria} />
      <section
        aria-label="Lọc sản phẩm"
        className={cn("grid w-full animate-appear gap-3", !open && "max-lg:hidden")}
      >
        {(items.length > 0 || categoryId) && (
          <div role="group" aria-label="Danh mục" className={GROUP_CLASSES}>
            <Chip href={href({ categoryId: undefined })} active={!categoryId}>
              Tất cả
            </Chip>
            {categoryId && !items.some(({ id }) => id === categoryId) && (
              <Chip href={href({ categoryId: undefined })} active>
                Danh mục đã chọn
              </Chip>
            )}
            {items.map((category) => (
              <CategoryChip
                key={category.id}
                category={category}
                active={category.id === categoryId}
                href={href({ categoryId: category.id })}
              />
            ))}
            {categories.data?.totalCount > items.length && (
              <Link
                href="/categories"
                className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-primary underline underline-offset-4"
              >
                Danh mục khác
              </Link>
            )}
          </div>
        )}
        {categories.isError && <p className="text-sm text-muted">Không tải được danh mục.</p>}
        <div role="group" aria-label="Giá và tình trạng" className={GROUP_CLASSES}>
          {PRICE_RANGES.map((range) => {
            const [min, max] = range;
            const chosen = isPriceRange(range);
            return (
              <Chip
                key={priceLabel(min, max)}
                active={chosen}
                href={href(
                  chosen
                    ? { minPrice: undefined, maxPrice: undefined }
                    : { minPrice: min, maxPrice: max },
                )}
              >
                {priceLabel(min, max)}
              </Chip>
            );
          })}
          <Chip href={href({ inStock: !inStock })} active={Boolean(inStock)}>
            Còn hàng
          </Chip>
          <PriceForm
            minPrice={minPrice}
            maxPrice={maxPrice}
            onSubmit={(values) => router.push(href(values), { scroll: false })}
          />
          {count > 0 && (
            <Link
              href={buildProductsHref("/products", { search, sort })}
              scroll={false}
              className="inline-flex min-h-11 items-center rounded-control px-2 text-sm font-semibold text-primary underline underline-offset-4"
            >
              Xóa bộ lọc
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
