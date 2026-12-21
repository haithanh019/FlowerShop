import { buildODataPageQuery, buildODataQuery } from "@/lib/odata/odata-query";
import { publicQueryOptions } from "@/lib/query/public-query";
import { requestPublicApi } from "@/lib/api/public-client";
import { ODATA_LIMITS } from "@/lib/odata/odata-schema";
import {
  isDateTime,
  isGuid,
  isNonBlankString,
  isRecord,
  mapODataCollection,
  withMappedQuery,
} from "@/lib/odata/odata-dto";

export const PRODUCT_PAGE_SIZE = ODATA_LIMITS.serverPageSize;
export const PRODUCT_MAX_PAGE = Math.floor(ODATA_LIMITS.maxSkip / PRODUCT_PAGE_SIZE) + 1;

// Storefront sort presets mapped onto the Backend orderBy whitelist; Id keeps pages deterministic.
export const PRODUCT_SORTS = Object.freeze({
  newest: Object.freeze([
    { field: "CreatedAt", direction: "desc" },
    { field: "Id", direction: "asc" },
  ]),
  "price-asc": Object.freeze([
    { field: "Price", direction: "asc" },
    { field: "Id", direction: "asc" },
  ]),
  "price-desc": Object.freeze([
    { field: "Price", direction: "desc" },
    { field: "Id", direction: "asc" },
  ]),
  "name-asc": Object.freeze([
    { field: "Name", direction: "asc" },
    { field: "Id", direction: "asc" },
  ]),
  "rating-desc": Object.freeze([
    { field: "AverageRating", direction: "desc" },
    { field: "Id", direction: "asc" },
  ]),
});
export const DEFAULT_PRODUCT_SORT = "newest";

const PRODUCT_FIELDS = Object.freeze([
  "Id",
  "Name",
  "Slug",
  "Description",
  "Price",
  "CategoryId",
  "IsInStock",
  "CreatedAt",
  "AverageRating",
  "ReviewCount",
]);

function isRating(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 1 && value <= 5;
}

export function mapProductODataDto(value) {
  if (!isRecord(value)) {
    throw new TypeError("Invalid product response from the API");
  }

  const description = value.Description ?? null;
  const averageRating = value.AverageRating ?? null;
  const reviewCount = value.ReviewCount;
  if (
    !isGuid(value.Id) ||
    !isNonBlankString(value.Name) ||
    !isNonBlankString(value.Slug) ||
    !(description === null || typeof description === "string") ||
    typeof value.Price !== "number" ||
    !Number.isFinite(value.Price) ||
    value.Price <= 0 ||
    !isGuid(value.CategoryId) ||
    typeof value.IsInStock !== "boolean" ||
    !isDateTime(value.CreatedAt) ||
    !Number.isSafeInteger(reviewCount) ||
    reviewCount < 0 ||
    !(averageRating === null || isRating(averageRating)) ||
    (reviewCount === 0) !== (averageRating === null)
  ) {
    throw new TypeError("Invalid product response from the API");
  }

  return Object.freeze({
    id: value.Id,
    name: value.Name,
    slug: value.Slug,
    description,
    price: value.Price,
    categoryId: value.CategoryId,
    isInStock: value.IsInStock,
    createdAt: value.CreatedAt,
    averageRating,
    reviewCount,
  });
}

export function mapProductODataCollection(payload) {
  return mapODataCollection(payload, mapProductODataDto, "product");
}

function productFilters({ categoryId, search, minPrice, maxPrice, inStock }) {
  const filters = [];
  if (categoryId !== undefined) {
    filters.push({ field: "CategoryId", operator: "eq", value: categoryId });
  }
  if (search !== undefined) {
    if (typeof search !== "string") throw new TypeError("Product search must be a string");
    const term = search.trim();
    if (term) filters.push({ field: "Name", operator: "contains", value: term });
  }
  if (minPrice !== undefined && maxPrice !== undefined && Number(minPrice) > Number(maxPrice)) {
    throw new TypeError("Minimum price cannot exceed maximum price");
  }
  if (minPrice !== undefined) filters.push({ field: "Price", operator: "ge", value: minPrice });
  if (maxPrice !== undefined) filters.push({ field: "Price", operator: "le", value: maxPrice });
  if (inStock !== undefined) {
    if (typeof inStock !== "boolean") throw new TypeError("inStock must be a boolean");
    // false means "do not filter"; the storefront never lists only out-of-stock products.
    if (inStock) filters.push({ field: "IsInStock", operator: "eq", value: true });
  }
  return filters;
}

// Newest first without criteria; used to walk the whole catalog.
export function getProductPageQuery(page) {
  return buildODataPageQuery("products.list", {
    page,
    orderBy: PRODUCT_SORTS[DEFAULT_PRODUCT_SORT],
    select: PRODUCT_FIELDS,
  });
}

export function getProductsQueryOptions({
  page = 1,
  pageSize = PRODUCT_PAGE_SIZE,
  sort = DEFAULT_PRODUCT_SORT,
  ...criteria
} = {}) {
  if (!Object.hasOwn(PRODUCT_SORTS, sort)) {
    throw new TypeError("Unsupported product sort");
  }
  const unknown = Object.keys(criteria).filter(
    (key) => !["categoryId", "search", "minPrice", "maxPrice", "inStock"].includes(key),
  );
  if (unknown.length) throw new TypeError("Unsupported product query option");

  const query = buildODataPageQuery("products.list", {
    page,
    pageSize,
    filters: productFilters(criteria),
    orderBy: PRODUCT_SORTS[sort],
    select: PRODUCT_FIELDS,
  });

  return withMappedQuery(publicQueryOptions("products.list", { query }), mapProductODataCollection);
}

export function getProductByIdQueryOptions(id) {
  return withMappedQuery(
    publicQueryOptions("products.detail", { params: { key: id } }),
    mapProductODataDto,
  );
}

export function buildProductSlugQuery(slug) {
  if (typeof slug !== "string" || !slug.trim()) {
    throw new TypeError("A product slug is required");
  }

  return buildODataQuery("products.list", {
    filters: [{ field: "Slug", operator: "eq", value: slug }],
    top: 1,
    count: true,
    select: PRODUCT_FIELDS,
  });
}

export function getProductBySlugQueryOptions(slug) {
  const options = publicQueryOptions("products.list", { query: buildProductSlugQuery(slug) });

  return {
    ...options,
    queryFn: async ({ signal }) => {
      const page = mapProductODataCollection(await options.queryFn({ signal }));
      const product = page.items[0];
      if (!product) return null;

      const detail = await requestPublicApi("products.detail", {
        params: { key: product.id },
        signal,
      });
      return mapProductODataDto(detail.data);
    },
  };
}
