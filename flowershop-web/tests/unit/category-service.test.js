// @vitest-environment node
import assert from "node:assert/strict";
import { it } from "vitest";
import {
  CATEGORY_MAX_PAGE,
  getCategoriesQueryOptions,
  getCategoryBySlugQueryOptions,
  mapCategoryODataCollection,
  mapCategoryODataDto,
} from "@/features/categories/category-service";

const id = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const otherId = "27a73a62-e2cc-431e-8b12-cc54c387b800";
const dto = {
  Id: id,
  Name: "Hoa hồng",
  Slug: "hoa-hong",
  Description: "Những đóa hoa hồng dành cho dịp đặc biệt.",
  CreatedAt: "2026-12-01T08:30:00Z",
  UpdatedAt: null,
};

it("maps the PascalCase category DTO into an immutable frontend model", () => {
  const category = mapCategoryODataDto(dto);
  assert.deepEqual(category, {
    id,
    name: "Hoa hồng",
    slug: "hoa-hong",
    description: "Những đóa hoa hồng dành cho dịp đặc biệt.",
    createdAt: dto.CreatedAt,
    updatedAt: null,
  });
  assert.ok(Object.isFrozen(category));
});

it("preserves nullable description and update timestamp", () => {
  const category = mapCategoryODataDto({ ...dto, Description: null, UpdatedAt: dto.CreatedAt });
  assert.equal(category.description, null);
  assert.equal(category.updatedAt, dto.CreatedAt);
});

it("normalizes omitted nullable OData fields to null", () => {
  const { Description, UpdatedAt, ...withoutNullableFields } = dto;
  const category = mapCategoryODataDto(withoutNullableFields);
  assert.equal(category.description, null);
  assert.equal(category.updatedAt, null);
});

it("maps only the public category DTO fields and ignores unrelated payload fields", () => {
  const category = mapCategoryODataDto({
    ...dto,
    IsActive: false,
    ProductCount: 99,
    ImageUrl: "https://example.invalid/category.jpg",
  });
  assert.deepEqual(Object.keys(category), [
    "id",
    "name",
    "slug",
    "description",
    "createdAt",
    "updatedAt",
  ]);
});

it("rejects malformed category identifiers and missing required fields", () => {
  for (const value of [
    { ...dto, Id: "not-a-guid" },
    { ...dto, Name: " " },
    { ...dto, Slug: "" },
    { ...dto, CreatedAt: "not-a-date" },
    { ...dto, UpdatedAt: 123 },
    null,
  ]) {
    assert.throws(() => mapCategoryODataDto(value), TypeError);
  }
});

it("maps an OData category collection and keeps its server count", () => {
  const page = mapCategoryODataCollection({ value: [dto], "@odata.count": 25 });
  assert.equal(page.totalCount, 25);
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].id, id);
  assert.ok(Object.isFrozen(page) && Object.isFrozen(page.items));
});

it("rejects malformed collection envelopes and invalid counts", () => {
  for (const payload of [
    null,
    { value: {}, "@odata.count": 0 },
    { value: [], "@odata.count": -1 },
    { value: [], "@odata.count": "0" },
    { value: [], "@odata.count": 1.5 },
  ]) {
    assert.throws(() => mapCategoryODataCollection(payload), TypeError);
  }
});

it("builds a deterministic first category page within the backend page-size limit", () => {
  const options = getCategoriesQueryOptions();
  const path = options.queryKey[2];
  const url = new URL(path, "http://localhost");
  assert.equal(options.queryKey[0], "public-api");
  assert.equal(options.queryKey[1], "categories.list");
  assert.equal(url.pathname, "/api/bff/categories.list");
  assert.equal(url.searchParams.get("$top"), "20");
  assert.equal(url.searchParams.get("$skip"), "0");
  assert.equal(url.searchParams.get("$count"), "true");
  assert.equal(url.searchParams.get("$orderby"), "Name asc,Id asc");
  assert.equal(url.searchParams.get("$select"), "Id,Name,Slug,Description,CreatedAt,UpdatedAt");
});

it("uses the requested page offset and keeps pages in separate cache entries", () => {
  const first = getCategoriesQueryOptions({ page: 1, pageSize: 20 });
  const second = getCategoriesQueryOptions({ page: 2, pageSize: 20 });
  const url = new URL(second.queryKey[2], "http://localhost");
  assert.equal(url.searchParams.get("$skip"), "20");
  assert.notDeepEqual(first.queryKey, second.queryKey);
  assert.equal(CATEGORY_MAX_PAGE, 501);
  assert.throws(() => getCategoriesQueryOptions({ page: CATEGORY_MAX_PAGE + 1 }), TypeError);
});

it("filters category detail by an escaped slug and requests one record", () => {
  const options = getCategoryBySlugQueryOptions("hoa-o'brien");
  const url = new URL(options.queryKey[2], "http://localhost");
  assert.equal(url.searchParams.get("$filter"), "Slug eq 'hoa-o''brien'");
  assert.equal(url.searchParams.get("$top"), "1");
  assert.equal(url.searchParams.get("$count"), "true");
});

it("keeps category slug lookups separate and rejects empty or oversized slugs", () => {
  const first = getCategoryBySlugQueryOptions("hoa-hong");
  const second = getCategoryBySlugQueryOptions("hoa-lan");
  assert.notDeepEqual(first.queryKey, second.queryKey);
  assert.throws(() => getCategoryBySlugQueryOptions(" "), TypeError);
  assert.throws(() => getCategoryBySlugQueryOptions("x".repeat(251)), TypeError);
});
