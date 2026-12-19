// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildProductsHref,
  parseProductParams,
  productFilterSchema,
} from "@/features/products/product-params";
import { getProductsQueryOptions } from "@/features/products/product-service";

const categoryId = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const form = { categoryId: "", minPrice: "", maxPrice: "", inStock: false, sort: "newest" };

describe("product URL criteria", () => {
  it("round-trips every supported criterion through the URL", () => {
    const criteria = {
      search: "hồng & lan",
      categoryId,
      minPrice: "100000",
      maxPrice: "500000",
      inStock: true,
      sort: "price-asc",
      page: 3,
    };
    const url = new URL(buildProductsHref("/products", criteria), "http://localhost");
    expect(parseProductParams(Object.fromEntries(url.searchParams))).toEqual(criteria);
    expect(() => getProductsQueryOptions(criteria)).not.toThrow();
  });

  it("omits defaults so the canonical list URL stays clean", () => {
    expect(buildProductsHref("/products", { ...form, page: 1 })).toBe("/products");
    expect(buildProductsHref("/categories/hoa-hong", { page: 2 })).toBe(
      "/categories/hoa-hong?page=2",
    );
    expect(parseProductParams({ sort: "newest", page: "1", inStock: "false" })).toEqual({});
  });

  it("drops invalid or repeated URL values instead of failing", () => {
    for (const raw of [
      { categoryId: "hoa-hong" },
      { minPrice: "-1", maxPrice: "1e5" },
      { minPrice: "500", maxPrice: "100" },
      { sort: "Price desc" },
      { sort: ["price-asc"] },
      { sort: "toString" },
      { page: "0" },
      { page: "502" },
      { page: "1.5" },
      { page: ["2", "3"] },
      { inStock: "1" },
      { categoryId: [categoryId, categoryId] },
    ]) {
      expect(parseProductParams(raw)).toEqual({});
    }
    expect(parseProductParams({ minPrice: "000500" })).toEqual({ minPrice: "500" });
  });
});

describe("productFilterSchema", () => {
  it("accepts empty prices and canonicalizes numbers", () => {
    expect(productFilterSchema.parse(form)).toEqual(form);
    expect(productFilterSchema.parse({ ...form, minPrice: " 0500 " }).minPrice).toBe("500");
  });

  it("reports invalid prices and an inverted range on the right field", () => {
    const paths = (value) =>
      productFilterSchema.safeParse({ ...form, ...value }).error.issues.map(({ path }) => path[0]);
    expect(paths({ minPrice: "abc" })).toEqual(["minPrice"]);
    expect(paths({ minPrice: "500.000" })).toEqual(["minPrice"]);
    expect(paths({ minPrice: "500", maxPrice: "100" })).toEqual(["maxPrice"]);
  });
});
