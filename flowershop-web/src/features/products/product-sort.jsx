"use client";

import { useRouter } from "next/navigation";
import Select from "@/components/ui/select";
import { buildProductsHref } from "@/features/products/product-params";
import { DEFAULT_PRODUCT_SORT } from "@/features/products/product-service";

const SORT_OPTIONS = [
  ["newest", "Mới nhất"],
  ["rating-desc", "Đánh giá cao"],
  ["price-asc", "Giá thấp đến cao"],
  ["price-desc", "Giá cao đến thấp"],
  ["name-asc", "Tên A–Z"],
];

// Every order starts again at the first page and keeps the keyword and the filters.
export default function ProductSort({ criteria }) {
  const router = useRouter();
  const { sort = DEFAULT_PRODUCT_SORT, page: _page, ...filters } = criteria;
  return (
    <Select
      aria-label="Sắp xếp sản phẩm"
      value={sort}
      onChange={({ target }) =>
        router.push(buildProductsHref("/products", { ...filters, sort: target.value }), {
          scroll: false,
        })
      }
      className="ml-auto w-auto! min-w-0 rounded-full! text-sm!"
    >
      {SORT_OPTIONS.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </Select>
  );
}
