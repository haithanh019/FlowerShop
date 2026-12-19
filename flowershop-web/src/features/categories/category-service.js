import { buildODataPageQuery, buildODataQuery } from "@/lib/odata/odata-query";
import { publicQueryOptions } from "@/lib/query/public-query";
import { requestPublicApi } from "@/lib/api/public-client";
import { ODATA_LIMITS } from "@/lib/odata/odata-schema";

export const CATEGORY_PAGE_SIZE = ODATA_LIMITS.serverPageSize;
export const CATEGORY_MAX_PAGE = Math.floor(ODATA_LIMITS.maxSkip / CATEGORY_PAGE_SIZE) + 1;

const CATEGORY_FIELDS = Object.freeze([
  "Id",
  "Name",
  "Slug",
  "Description",
  "CreatedAt",
  "UpdatedAt",
]);
const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isDateTime(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

export function mapCategoryODataDto(value) {
  if (!isRecord(value)) {
    throw new TypeError("Invalid category response from the API");
  }

  const description = value.Description ?? null;
  const updatedAt = value.UpdatedAt ?? null;
  if (
    typeof value.Id !== "string" ||
    !GUID_PATTERN.test(value.Id) ||
    typeof value.Name !== "string" ||
    !value.Name.trim() ||
    typeof value.Slug !== "string" ||
    !value.Slug.trim() ||
    !(description === null || typeof description === "string") ||
    !isDateTime(value.CreatedAt) ||
    !(updatedAt === null || isDateTime(updatedAt))
  ) {
    throw new TypeError("Invalid category response from the API");
  }

  return Object.freeze({
    id: value.Id,
    name: value.Name,
    slug: value.Slug,
    description,
    createdAt: value.CreatedAt,
    updatedAt,
  });
}

export function mapCategoryODataCollection(payload) {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.value) ||
    !Number.isSafeInteger(payload["@odata.count"]) ||
    payload["@odata.count"] < 0
  ) {
    throw new TypeError("Invalid category collection from the API");
  }

  return Object.freeze({
    items: Object.freeze(payload.value.map(mapCategoryODataDto)),
    totalCount: payload["@odata.count"],
  });
}

function mapQueryResult(options, mapper) {
  return {
    ...options,
    queryFn: async ({ signal }) => mapper(await options.queryFn({ signal })),
  };
}

export function getCategoriesQueryOptions({ page = 1, pageSize = CATEGORY_PAGE_SIZE } = {}) {
  const query = buildODataPageQuery("categories.list", {
    page,
    pageSize,
    orderBy: [
      { field: "Name", direction: "asc" },
      { field: "Id", direction: "asc" },
    ],
    select: CATEGORY_FIELDS,
  });

  return mapQueryResult(
    publicQueryOptions("categories.list", { query }),
    mapCategoryODataCollection,
  );
}

export function getCategoryBySlugQueryOptions(slug) {
  if (typeof slug !== "string" || !slug.trim()) {
    throw new TypeError("A category slug is required");
  }

  const query = buildODataQuery("categories.list", {
    filters: [{ field: "Slug", operator: "eq", value: slug }],
    top: 1,
    count: true,
    select: CATEGORY_FIELDS,
  });
  const options = publicQueryOptions("categories.list", { query });

  return {
    ...options,
    queryFn: async ({ signal }) => {
      const page = mapCategoryODataCollection(await options.queryFn({ signal }));
      const category = page.items[0];
      if (!category) return null;

      const detail = await requestPublicApi("categories.detail", {
        params: { key: category.id },
        signal,
      });
      return mapCategoryODataDto(detail.data);
    },
  };
}
