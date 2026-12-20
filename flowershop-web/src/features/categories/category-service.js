import { buildODataPageQuery, buildODataQuery } from "@/lib/odata/odata-query";
import { publicEndpointKey, publicQueryOptions } from "@/lib/query/public-query";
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
export function mapCategoryODataDto(value) {
  if (!isRecord(value)) {
    throw new TypeError("Invalid category response from the API");
  }

  const description = value.Description ?? null;
  const updatedAt = value.UpdatedAt ?? null;
  if (
    !isGuid(value.Id) ||
    !isNonBlankString(value.Name) ||
    !isNonBlankString(value.Slug) ||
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
  return mapODataCollection(payload, mapCategoryODataDto, "category");
}

export function getCategoryPageQuery(page = 1, pageSize = CATEGORY_PAGE_SIZE) {
  return buildODataPageQuery("categories.list", {
    page,
    pageSize,
    orderBy: [
      { field: "Name", direction: "asc" },
      { field: "Id", direction: "asc" },
    ],
    select: CATEGORY_FIELDS,
  });
}

export function getCategoriesQueryOptions({ page, pageSize } = {}) {
  return withMappedQuery(
    publicQueryOptions("categories.list", { query: getCategoryPageQuery(page, pageSize) }),
    mapCategoryODataCollection,
  );
}

// Every category, for choosing one in a form.
export function getAllCategoriesQueryOptions() {
  return {
    queryKey: [...publicEndpointKey("categories.list"), "all"],
    queryFn: async ({ signal }) => {
      const items = [];
      for (let page = 1; page <= CATEGORY_MAX_PAGE; page += 1) {
        const query = getCategoryPageQuery(page);
        const { data } = await requestPublicApi("categories.list", { query, signal });
        const result = mapCategoryODataCollection(data);
        items.push(...result.items);
        if (!result.items.length || items.length >= result.totalCount) break;
      }
      return items;
    },
  };
}

export function getCategoryByIdQueryOptions(id) {
  return withMappedQuery(
    publicQueryOptions("categories.detail", { params: { key: id } }),
    mapCategoryODataDto,
  );
}

export function buildCategorySlugQuery(slug) {
  if (typeof slug !== "string" || !slug.trim()) {
    throw new TypeError("A category slug is required");
  }

  return buildODataQuery("categories.list", {
    filters: [{ field: "Slug", operator: "eq", value: slug }],
    top: 1,
    count: true,
    select: CATEGORY_FIELDS,
  });
}

export function getCategoryBySlugQueryOptions(slug) {
  const options = publicQueryOptions("categories.list", { query: buildCategorySlugQuery(slug) });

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
