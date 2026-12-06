// @vitest-environment node
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { ODATA_LIMITS, ODATA_SCHEMAS } from "@/lib/odata/odata-schema";
import { API_ENDPOINTS } from "@/lib/api/endpoints";

const root = new URL("../../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const TYPES = {
  Guid: "guid",
  string: "string",
  decimal: "decimal",
  int: "int",
  bool: "boolean",
  DateTime: "date",
};
const entities = [
  ["products.list", "Products", "Products/ProductODataDto"],
  ["categories.list", "Categories", "Categories/CategoryODataDto"],
  ["adminProducts.list", "AdminProducts", "Products/AdminProductODataDto"],
];

function readFields(path) {
  const source = read(`FlowerShop.Application/DTOs/${path}.cs`);
  const fields = {};
  for (const [, type, nullable, name] of source.matchAll(
    /\bpublic\s+(\w+)(\??)\s+(\w+)\s*\{\s*get;\s*set;\s*\}/g,
  )) {
    assert.ok(Object.hasOwn(TYPES, type), `Unsupported DTO type: ${type}`);
    fields[name] = TYPES[type] + nullable;
  }
  assert.ok(Object.keys(fields).length, "No DTO properties found");
  return fields;
}

describe("OData backend source contract", () => {
  for (const [key, entity, dto] of entities) {
    it(`matches ${entity} DTO fields and controller sorting whitelist`, () => {
      const source = read(`FlowerShop.API/Controllers/OData/${entity}Controller.cs`);
      const sortable = source.match(/\[ReadOnlyODataQuery\(\s*"([^"]+)"\s*\)\]/)?.[1];
      assert.ok(sortable, "Missing controller sort whitelist");
      assert.deepEqual(ODATA_SCHEMAS[key].fields, readFields(dto));
      assert.deepEqual(ODATA_SCHEMAS[key].sortable, sortable.split(","));
    });
  }

  it("matches backend OData numeric limits", () => {
    const source = read("FlowerShop.API/OData/ReadOnlyODataQueryAttribute.cs");
    for (const [name, value] of Object.entries({
      PageSize: ODATA_LIMITS.serverPageSize,
      MaxTop: ODATA_LIMITS.maxTop,
      MaxSkip: ODATA_LIMITS.maxSkip,
      MaxNodeCount: ODATA_LIMITS.maxFilterNodes,
      MaxOrderByNodeCount: ODATA_LIMITS.maxOrderBy,
    })) {
      const match = source.match(new RegExp(`\\b${name}\\s*=\\s*(\\d+)\\s*;`));
      assert.ok(match, `Missing backend setting ${name}`);
      assert.equal(Number(match[1]), value, name);
    }
    assert.match(source, /EnsureStableOrdering\s*=\s*true\s*;/);
  });

  it("matches the allowed OData query options and EDM entity sets", () => {
    const source = read("FlowerShop.API/OData/ReadOnlyODataQueryAttribute.cs");
    const edm = read("FlowerShop.API/OData/EdmModelFactory.cs");
    const options = [...source.matchAll(/AllowedQueryOptions\.(\w+)/g)]
      .map(([, name]) => `$${name.toLowerCase()}`)
      .sort();
    const sets = [...edm.matchAll(/\.EntitySet<\w+>\("([^"]+)"\)/g)].map(([, name]) => name).sort();
    assert.deepEqual(sets, entities.map(([, name]) => name).sort());
    assert.deepEqual(Object.keys(ODATA_SCHEMAS).sort(), entities.map(([key]) => key).sort());
    for (const [key, name] of entities) {
      assert.equal(API_ENDPOINTS[key].path, `/odata/v1/${name}`);
      assert.deepEqual([...API_ENDPOINTS[key].query].sort(), options);
    }
  });
});
