import { z } from "zod";
import {
  DEFAULT_PRODUCT_SORT,
  PRODUCT_MAX_PAGE,
  PRODUCT_SORTS,
} from "@/features/products/product-service";
import { isGuid } from "@/lib/odata/odata-dto";
import { normalizeSearchTerm } from "@/utils/navigation";

const PRICE = /^\d{1,12}$/;
const priceField = z
  .string()
  .trim()
  .refine((value) => !value || PRICE.test(value), "Vui lòng nhập số nguyên, ví dụ 500000.")
  .transform((value) => value && String(Number(value)));

export const productFilterSchema = z
  .object({
    categoryId: z.string(),
    minPrice: priceField,
    maxPrice: priceField,
    inStock: z.boolean(),
    sort: z.string(),
  })
  .refine(
    ({ minPrice, maxPrice }) => !minPrice || !maxPrice || Number(minPrice) <= Number(maxPrice),
    { path: ["maxPrice"], message: "Giá đến phải lớn hơn hoặc bằng giá từ." },
  );

function parsePrice(value) {
  return typeof value === "string" && PRICE.test(value) ? String(Number(value)) : undefined;
}

// URL input is untrusted: keep only valid, non-default criteria so a bad link never breaks the page.
export function parseProductParams(raw) {
  const criteria = {};
  const search = normalizeSearchTerm(raw.q);
  if (search) criteria.search = search;
  if (isGuid(raw.categoryId)) criteria.categoryId = raw.categoryId;

  const minPrice = parsePrice(raw.minPrice);
  const maxPrice = parsePrice(raw.maxPrice);
  if (!(Number(minPrice) > Number(maxPrice))) {
    if (minPrice) criteria.minPrice = minPrice;
    if (maxPrice) criteria.maxPrice = maxPrice;
  }
  if (raw.inStock === "true") criteria.inStock = true;
  if (
    typeof raw.sort === "string" &&
    raw.sort !== DEFAULT_PRODUCT_SORT &&
    Object.hasOwn(PRODUCT_SORTS, raw.sort)
  ) {
    criteria.sort = raw.sort;
  }
  const page = typeof raw.page === "string" && /^\d{1,3}$/.test(raw.page) ? Number(raw.page) : 1;
  if (page > 1 && page <= PRODUCT_MAX_PAGE) criteria.page = page;
  return criteria;
}

export function buildProductsHref(basePath, { search, sort, page, ...filters } = {}) {
  const query = new URLSearchParams();
  if (search) query.set("q", search);
  for (const [name, value] of Object.entries(filters)) {
    if (value) query.set(name, String(value));
  }
  if (sort && sort !== DEFAULT_PRODUCT_SORT) query.set("sort", sort);
  if (page > 1) query.set("page", String(page));
  return query.size ? `${basePath}?${query}` : basePath;
}
