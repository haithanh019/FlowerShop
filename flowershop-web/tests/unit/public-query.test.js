// @vitest-environment node
import { describe, expect, it } from "vitest";
import { publicEndpointKey, publicQueryOptions } from "@/lib/query/public-query";

const id = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const otherId = "27a73a62-e2cc-431e-8b12-cc54c387b800";

const keyOf = (key, options) => publicQueryOptions(key, options).queryKey;

describe("public query keys", () => {
  it("uses a public endpoint namespace", () => {
    expect(keyOf("products.list")).toEqual([
      "public-api",
      "products.list",
      "/api/bff/products.list",
    ]);
    expect(publicEndpointKey("products.list")).toEqual(["public-api", "products.list"]);
  });

  it("canonicalizes query parameter order and wire-equivalent primitives", () => {
    expect(keyOf("products.list", { query: { $top: 12, $count: true } })).toEqual(
      keyOf("products.list", { query: { $count: "true", $top: "12" } }),
    );
  });

  it("canonicalizes URLSearchParams and objects", () => {
    expect(keyOf("products.list", { query: new URLSearchParams("$skip=12&$top=12") })).toEqual(
      keyOf("products.list", { query: { $top: 12, $skip: 12 } }),
    );
  });

  it("separates pages and filter values", () => {
    const first = keyOf("products.list", { query: { $skip: 0, $filter: "Price le 500" } });
    expect(first).not.toEqual(
      keyOf("products.list", { query: { $skip: 12, $filter: "Price le 500" } }),
    );
    expect(first).not.toEqual(
      keyOf("products.list", { query: { $skip: 0, $filter: "Price le 600" } }),
    );
  });

  it("separates detail identifiers and endpoint families", () => {
    expect(keyOf("products.detail", { params: { key: id } })).not.toEqual(
      keyOf("products.detail", { params: { key: otherId } }),
    );
    expect(keyOf("products.list")).not.toEqual(keyOf("categories.list"));
  });

  it.each(["auth.login", "cart.get", "adminProducts.list", "unknown"])(
    "rejects non-public-read endpoint %s",
    (key) => {
      expect(() => keyOf(key)).toThrow();
    },
  );

  it("rejects malformed or missing route identifiers", () => {
    expect(() => keyOf("products.detail", { params: { key: "bad" } })).toThrow();
    expect(() => keyOf("products.detail")).toThrow();
  });

  it("rejects unsupported and duplicate query parameters", () => {
    expect(() => keyOf("products.list", { query: { $expand: "Images" } })).toThrow();
    expect(() => keyOf("products.list", { query: new URLSearchParams("$top=1&$top=2") })).toThrow();
  });

  it("protects query keys from accidental mutation", () => {
    expect(Object.isFrozen(keyOf("products.list"))).toBe(true);
    expect(Object.isFrozen(publicEndpointKey("products.list"))).toBe(true);
  });
});
