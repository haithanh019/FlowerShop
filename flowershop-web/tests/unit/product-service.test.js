// @vitest-environment node
import assert from "node:assert/strict";
import { it } from "vitest";
import {
  DEFAULT_PRODUCT_SORT,
  PRODUCT_MAX_PAGE,
  PRODUCT_SORTS,
  getProductBySlugQueryOptions,
  getProductsQueryOptions,
  mapProductODataCollection,
  mapProductODataDto,
} from "@/features/products/product-service";

const id = "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a";
const categoryId = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const dto = {
  Id: id,
  Name: "Bó hồng đỏ",
  Slug: "bo-hong-do",
  Description: "Mười hai đóa hồng đỏ.",
  Price: 450000,
  CategoryId: categoryId,
  IsInStock: true,
  CreatedAt: "2026-12-01T08:30:00Z",
  AverageRating: 4.67,
  ReviewCount: 3,
};

function searchParams(options) {
  return new URL(options.queryKey[2], "http://localhost").searchParams;
}

it("maps the PascalCase public product DTO into an immutable frontend model", () => {
  const product = mapProductODataDto(dto);
  assert.deepEqual(product, {
    id,
    name: "Bó hồng đỏ",
    slug: "bo-hong-do",
    description: "Mười hai đóa hồng đỏ.",
    price: 450000,
    categoryId,
    isInStock: true,
    createdAt: dto.CreatedAt,
    averageRating: 4.67,
    reviewCount: 3,
  });
  assert.ok(Object.isFrozen(product));
});

it("normalizes omitted nullable fields and keeps unrated products without an average", () => {
  const { Description, AverageRating, ...rest } = dto;
  const product = mapProductODataDto({ ...rest, ReviewCount: 0, IsInStock: false });
  assert.equal(product.description, null);
  assert.equal(product.averageRating, null);
  assert.equal(product.reviewCount, 0);
  assert.equal(product.isInStock, false);
});

it("maps only public product fields and never exposes admin stock data", () => {
  const product = mapProductODataDto({ ...dto, StockQuantity: 7, IsActive: true, ImageUrl: "x" });
  assert.deepEqual(Object.keys(product), [
    "id",
    "name",
    "slug",
    "description",
    "price",
    "categoryId",
    "isInStock",
    "createdAt",
    "averageRating",
    "reviewCount",
  ]);
});

it("rejects malformed product DTOs", () => {
  for (const value of [
    null,
    [],
    { ...dto, Id: "not-a-guid" },
    { ...dto, Name: " " },
    { ...dto, Slug: "" },
    { ...dto, Description: 1 },
    { ...dto, Price: "450000" },
    { ...dto, Price: 0 },
    { ...dto, Price: Number.NaN },
    { ...dto, CategoryId: null },
    { ...dto, IsInStock: "true" },
    { ...dto, CreatedAt: "not-a-date" },
    { ...dto, ReviewCount: -1 },
    { ...dto, ReviewCount: 1.5 },
    { ...dto, AverageRating: 5.5 },
    { ...dto, AverageRating: "4.5" },
    { ...dto, AverageRating: null },
    { ...dto, ReviewCount: 0 },
  ]) {
    assert.throws(() => mapProductODataDto(value), TypeError);
  }
});

it("maps an OData product collection and rejects malformed envelopes", () => {
  const page = mapProductODataCollection({ value: [dto], "@odata.count": 41 });
  assert.equal(page.totalCount, 41);
  assert.equal(page.items[0].slug, "bo-hong-do");
  assert.ok(Object.isFrozen(page) && Object.isFrozen(page.items));
  for (const payload of [null, { value: {}, "@odata.count": 0 }, { value: [] }]) {
    assert.throws(() => mapProductODataCollection(payload), TypeError);
  }
});

it("builds a deterministic first product page with the default newest sort", () => {
  const options = getProductsQueryOptions();
  const params = searchParams(options);
  assert.deepEqual(options.queryKey.slice(0, 2), ["public-api", "products.list"]);
  assert.equal(new URL(options.queryKey[2], "http://localhost").pathname, "/api/bff/products.list");
  assert.equal(DEFAULT_PRODUCT_SORT, "newest");
  assert.equal(params.get("$top"), "20");
  assert.equal(params.get("$skip"), "0");
  assert.equal(params.get("$count"), "true");
  assert.equal(params.get("$orderby"), "CreatedAt desc,Id asc");
  assert.equal(
    params.get("$select"),
    "Id,Name,Slug,Description,Price,CategoryId,IsInStock,CreatedAt,AverageRating,ReviewCount",
  );
  assert.equal(params.has("$filter"), false);
});

it("maps every sort preset onto the backend orderBy whitelist", () => {
  const expected = {
    newest: "CreatedAt desc,Id asc",
    "price-asc": "Price asc,Id asc",
    "price-desc": "Price desc,Id asc",
    "name-asc": "Name asc,Id asc",
    "rating-desc": "AverageRating desc,Id asc",
  };
  assert.deepEqual(Object.keys(PRODUCT_SORTS), Object.keys(expected));
  for (const [sort, orderBy] of Object.entries(expected)) {
    assert.equal(searchParams(getProductsQueryOptions({ sort })).get("$orderby"), orderBy);
  }
  assert.throws(() => getProductsQueryOptions({ sort: "Price desc" }), TypeError);
});

it("combines category, escaped search, price range and stock filters", () => {
  const params = searchParams(
    getProductsQueryOptions({
      categoryId,
      search: "  hồng o'hara ",
      minPrice: "100000",
      maxPrice: 500000,
      inStock: true,
    }),
  );
  assert.equal(
    params.get("$filter"),
    `CategoryId eq ${categoryId} and contains(Name,'hồng o''hara') and Price ge 100000 and Price le 500000 and IsInStock eq true`,
  );
});

it("omits empty search and a false stock flag from the filter", () => {
  const params = searchParams(getProductsQueryOptions({ search: "   ", inStock: false }));
  assert.equal(params.has("$filter"), false);
});

it("rejects invalid product criteria before any request is built", () => {
  for (const input of [
    { categoryId: "not-a-guid" },
    { search: 1 },
    { search: "x".repeat(251) },
    { minPrice: "1e5" },
    { minPrice: 500000, maxPrice: 100000 },
    { inStock: "yes" },
    { rating: 5 },
    { page: PRODUCT_MAX_PAGE + 1 },
    { pageSize: 21 },
  ]) {
    assert.throws(() => getProductsQueryOptions(input), TypeError);
  }
  assert.equal(PRODUCT_MAX_PAGE, 501);
});

it("keeps pages and criteria in separate cache entries", () => {
  const keys = [
    getProductsQueryOptions(),
    getProductsQueryOptions({ page: 2 }),
    getProductsQueryOptions({ categoryId }),
    getProductsQueryOptions({ sort: "price-asc" }),
  ].map((options) => options.queryKey[2]);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(searchParams(getProductsQueryOptions({ page: 3 })).get("$skip"), "40");
});

it("filters product detail by an escaped slug and requests one record", () => {
  const params = searchParams(getProductBySlugQueryOptions("hoa-o'brien"));
  assert.equal(params.get("$filter"), "Slug eq 'hoa-o''brien'");
  assert.equal(params.get("$top"), "1");
  assert.equal(params.get("$count"), "true");
  assert.throws(() => getProductBySlugQueryOptions(" "), TypeError);
  assert.throws(() => getProductBySlugQueryOptions("x".repeat(251)), TypeError);
});
