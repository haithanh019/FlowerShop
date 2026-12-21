import Link from "next/link";
import { buildProductsHref } from "@/features/products/product-params";
import { DEFAULT_PRODUCT_SORT } from "@/features/products/product-service";
import { cn } from "@/utils/cn";

const SORT_OPTIONS = [
  ["newest", "Mới nhất"],
  ["rating-desc", "Đánh giá cao"],
  ["price-asc", "Giá thấp đến cao"],
  ["price-desc", "Giá cao đến thấp"],
  ["name-asc", "Tên A–Z"],
];

// Every order starts again at the first page and keeps the keyword and the filters.
export default function ProductSort({ criteria }) {
  const { sort = DEFAULT_PRODUCT_SORT, page: _page, ...filters } = criteria;
  return (
    <nav
      aria-label="Sắp xếp sản phẩm"
      className="flex items-center gap-3 rounded-control bg-surface px-3 py-2 text-sm sm:px-5"
    >
      <span aria-hidden="true" className="text-muted max-sm:hidden">
        Sắp xếp
      </span>
      <ul className="flex min-w-0 gap-1 overflow-x-auto p-1">
        {SORT_OPTIONS.map(([value, label]) => (
          <li key={value} className="shrink-0">
            <Link
              href={buildProductsHref("/products", { ...filters, sort: value })}
              prefetch={false}
              scroll={false}
              aria-current={value === sort ? "true" : undefined}
              className={cn(
                "inline-flex min-h-10 items-center rounded-full px-4 font-medium",
                value === sort
                  ? "bg-primary text-on-primary"
                  : "text-foreground hover:bg-blush hover:text-primary",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
