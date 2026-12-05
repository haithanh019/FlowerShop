// @vitest-environment node
import assert from "node:assert/strict";
import { it } from "vitest";
import { buildODataPageQuery, buildODataQuery } from "@/lib/odata/odata-query";
import { ODATA_LIMITS, ODATA_SCHEMAS } from "@/lib/odata/odata-schema";

const key = "products.list";
const id = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const predicate = (field, operator, value) => ({ field, operator, value });
const filter = (field, operator, value, endpoint = key) =>
  buildODataQuery(endpoint, { filters: [predicate(field, operator, value)] }).$filter;
const rejects = (options, endpoint = key) =>
  assert.throws(() => buildODataQuery(endpoint, options), TypeError);

it("defines exactly three immutable entity schemas with distinct field sets", () => {
  assert.deepEqual(Object.keys(ODATA_SCHEMAS), [key, "categories.list", "adminProducts.list"]);
  assert.ok(Object.isFrozen(ODATA_LIMITS));
  for (const schema of Object.values(ODATA_SCHEMAS)) {
    assert.ok(
      Object.isFrozen(schema) && Object.isFrozen(schema.fields) && Object.isFrozen(schema.sortable),
    );
  }
  assert.equal(Object.hasOwn(ODATA_SCHEMAS[key].fields, "StockQuantity"), false);
  assert.equal(Object.hasOwn(ODATA_SCHEMAS["adminProducts.list"].fields, "StockQuantity"), true);
});
it("creates an immutable empty query without inventing defaults", () => {
  const query = buildODataQuery(key);
  assert.deepEqual(query, {});
  assert.ok(Object.isFrozen(query));
});
it("combines typed price, category and stock filters with AND", () => {
  assert.deepEqual(
    buildODataQuery(key, {
      filters: [
        predicate("Price", "le", "500000.25"),
        predicate("CategoryId", "eq", id),
        predicate("IsInStock", "eq", true),
      ],
    }),
    { $filter: `Price le 500000.25 and CategoryId eq ${id} and IsInStock eq true` },
  );
});
it("supports a flat OR group", () => {
  assert.equal(
    buildODataQuery(key, {
      join: "or",
      filters: [predicate("Name", "eq", "Rose"), predicate("Name", "eq", "Tulip")],
    }).$filter,
    "Name eq 'Rose' or Name eq 'Tulip'",
  );
});
it("escapes apostrophes and preserves Unicode and special characters", () => {
  assert.equal(
    filter("Name", "contains", "Hoa O'Brien & 🌹"),
    "contains(Name,'Hoa O''Brien & 🌹')",
  );
});
it("keeps an attempted filter injection inside one quoted literal", () => {
  assert.equal(
    filter("Name", "eq", "x' or Price gt 0 or Name eq 'y"),
    "Name eq 'x'' or Price gt 0 or Name eq ''y'",
  );
});
it("supports startswith and endswith on string fields", () => {
  assert.equal(filter("Name", "startswith", "Hoa"), "startswith(Name,'Hoa')");
  assert.equal(filter("Slug", "endswith", "rose"), "endswith(Slug,'rose')");
});
it("supports numeric comparisons and nullable rating", () => {
  assert.equal(filter("ReviewCount", "ge", 3), "ReviewCount ge 3");
  assert.equal(filter("AverageRating", "eq", null), "AverageRating eq null");
  assert.equal(filter("AverageRating", "gt", 4.5), "AverageRating gt 4.5");
});
it("supports explicit UTC date-time literals", () => {
  assert.equal(
    filter("CreatedAt", "ge", "2026-12-01T00:00:00Z"),
    "CreatedAt ge 2026-12-01T00:00:00Z",
  );
  assert.equal(filter("UpdatedAt", "ne", null, "categories.list"), "UpdatedAt ne null");
});
it("allows admin-only stock and active fields only in admin schema", () => {
  assert.equal(filter("StockQuantity", "gt", 0, "adminProducts.list"), "StockQuantity gt 0");
  assert.equal(filter("IsActive", "eq", false, "adminProducts.list"), "IsActive eq false");
  rejects({ filters: [predicate("StockQuantity", "gt", 0)] });
});
it("builds two allowed sort fields with stable requested order", () => {
  assert.equal(
    buildODataQuery(key, { orderBy: [{ field: "Price", direction: "desc" }, { field: "Id" }] })
      .$orderby,
    "Price desc,Id asc",
  );
});
it("builds a PascalCase selection", () => {
  assert.equal(buildODataQuery(key, { select: ["Id", "Name", "Price"] }).$select, "Id,Name,Price");
});
it("accepts top and skip boundaries plus false count", () => {
  assert.deepEqual(buildODataQuery(key, { top: 100, skip: 10000, count: false }), {
    $top: 100,
    $skip: 10000,
    $count: false,
  });
  assert.deepEqual(buildODataQuery(key, { top: 0, skip: 0 }), { $top: 0, $skip: 0 });
});
it("builds the default first UI page and a later page", () => {
  assert.deepEqual(buildODataPageQuery(key), { $top: 20, $skip: 0, $count: true });
  assert.deepEqual(buildODataPageQuery(key, { page: 3, pageSize: 10, count: false }), {
    $top: 10,
    $skip: 20,
    $count: false,
  });
});
it("retains filters, sort and select in a page query", () => {
  assert.deepEqual(
    buildODataPageQuery(key, {
      page: 2,
      filters: [predicate("IsInStock", "eq", true)],
      orderBy: [{ field: "Id" }],
      select: ["Id"],
    }),
    {
      $filter: "IsInStock eq true",
      $orderby: "Id asc",
      $select: "Id",
      $top: 20,
      $skip: 20,
      $count: true,
    },
  );
});
it("rejects REST, detail and unknown endpoint keys", () => {
  for (const endpoint of ["cart.get", "products.detail", "constructor", "unknown"])
    rejects({}, endpoint);
});
it("rejects raw expressions and unsupported options", () => {
  for (const options of [
    { $filter: "Price gt 0" },
    { expand: "Images" },
    { filters: ["Price gt 0"] },
    { filters: [{ field: "Price", operator: "gt", value: 1, raw: true }] },
    null,
    [],
  ])
    rejects(options);
});
it("rejects unknown, wrong-case and prototype field names", () => {
  for (const field of ["price", "Category/Name", "__proto__", "constructor"])
    rejects({ filters: [predicate(field, "eq", 1)] });
});
it("rejects unsupported operators and injected operator text", () => {
  for (const operator of ["add", "in", "eq 1 or", "EQ"])
    rejects({ filters: [predicate("Price", operator, 1)] });
  rejects({ filters: [predicate("Price", "contains", "1")] });
});
it("rejects ordered boolean, GUID and string comparisons", () => {
  for (const entry of [
    predicate("IsInStock", "gt", true),
    predicate("Id", "lt", id),
    predicate("Name", "gt", "A"),
  ])
    rejects({ filters: [entry] });
});
it("rejects invalid GUID literals", () => {
  for (const value of ["../admin", `${id}\n`, "'" + id + "'"])
    rejects({ filters: [predicate("Id", "eq", value)] });
});
it("rejects non-boolean and invalid integer literals", () => {
  for (const entry of [
    predicate("IsInStock", "eq", "true"),
    predicate("ReviewCount", "eq", 1.5),
    predicate("ReviewCount", "eq", 2147483648),
    predicate("ReviewCount", "eq", "2"),
  ])
    rejects({ filters: [entry] });
});
it("rejects unsafe decimal values and injected numeric literals", () => {
  for (const value of [
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    "1e3",
    "1 or true",
    "1.2.3",
    1e-8,
    "1\n",
    "9".repeat(30),
  ])
    rejects({ filters: [predicate("Price", "eq", value)] });
});
it("rejects invalid dates and dates without UTC timezone", () => {
  for (const value of [
    "2026-02-30T00:00:00Z",
    "2026-12-01",
    "2026-12-01T00:00:00",
    "0000-01-01T00:00:00Z",
    "2026-01-01T24:00:00Z",
  ])
    rejects({ filters: [predicate("CreatedAt", "eq", value)] });
});
it("rejects null for required fields or non-equality operators", () => {
  rejects({ filters: [predicate("Price", "eq", null)] });
  rejects({ filters: [predicate("AverageRating", "gt", null)] });
});
it("rejects control characters, lone surrogates and oversized strings", () => {
  for (const value of ["x\n", "\uD800", "x".repeat(251), 123])
    rejects({ filters: [predicate("Name", "eq", value)] });
});
it("limits filter group size and join operators", () => {
  rejects({ filters: Array.from({ length: 6 }, () => predicate("Price", "gt", 0)) });
  rejects({ join: "xor" });
  rejects({ filters: Array(1) });
  assert.ok(
    buildODataQuery(key, { filters: Array.from({ length: 5 }, () => predicate("Price", "gt", 0)) })
      .$filter,
  );
});
it("rejects unsupported, duplicate and excessive sort fields", () => {
  for (const orderBy of [
    [{ field: "Description" }],
    [{ field: "IsInStock" }],
    [{ field: "Price", direction: "desc;" }],
    [{ field: "Id" }, { field: "Id" }],
    [{ field: "Id" }, { field: "Name" }, { field: "Price" }],
  ])
    rejects({ orderBy });
  rejects({ orderBy: [{ field: "UpdatedAt" }] }, "categories.list");
});
it("rejects invalid selections", () => {
  for (const select of [[], ["*"], ["Id", "Id"], ["StockQuantity"], "Id", Array(1)])
    rejects({ select });
});
it("rejects pagination outside backend limits and non-boolean count", () => {
  for (const options of [
    { top: 101 },
    { top: -1 },
    { skip: 10001 },
    { skip: 1.5 },
    { top: "20" },
    { count: "true" },
  ])
    rejects(options);
});
it("rejects page sizes above server page size and excessive offsets", () => {
  for (const options of [
    { page: 0 },
    { page: 1.5 },
    { pageSize: 21 },
    { pageSize: 0 },
    { page: 502 },
    { top: 1 },
    { skip: 0 },
    null,
    [],
  ])
    assert.throws(() => buildODataPageQuery(key, options), TypeError);
  assert.equal(buildODataPageQuery(key, { page: 501 }).$skip, 10000);
});
it("enforces the transport encoded query length limit", () => {
  assert.throws(
    () =>
      buildODataQuery(key, {
        filters: Array.from({ length: 5 }, () => predicate("Name", "contains", "🌹".repeat(125))),
      }),
    /Query is too long/,
  );
});
