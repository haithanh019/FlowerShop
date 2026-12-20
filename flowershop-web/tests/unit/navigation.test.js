// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isActivePath, normalizeSearchTerm } from "@/utils/navigation";
import { getProductsQueryOptions } from "@/features/products/product-service";
import { ACCOUNT_LINKS, STOREFRONT_LINKS } from "@/constants/navigation";

describe("navigation helpers", () => {
  it("matches home only at the root", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/products", "/")).toBe(false);
  });
  it("matches a route and its nested paths but not similar prefixes", () => {
    expect(isActivePath("/products", "/products")).toBe(true);
    expect(isActivePath("/products/abc", "/products")).toBe(true);
    expect(isActivePath("/products-other", "/products")).toBe(false);
    expect(isActivePath(null, "/products")).toBe(false);
  });
  it("normalizes a single search parameter", () => {
    expect(normalizeSearchTerm("  Hoa hồng & tulip  ")).toBe("Hoa hồng & tulip");
    expect(normalizeSearchTerm(" ")).toBe("");
    expect(normalizeSearchTerm(["a", "b"])).toBe("");
    expect(normalizeSearchTerm(undefined)).toBe("");
    expect(normalizeSearchTerm("a".repeat(300))).toHaveLength(250);
  });
  it("always returns a search term accepted by the product query", () => {
    expect(normalizeSearchTerm("hoa\thồng\u0000")).toBe("hoa hồng");
    expect(normalizeSearchTerm("hồng".normalize("NFD"))).toBe("hồng".normalize("NFC"));
    expect(normalizeSearchTerm("\u0001")).toBe("");
    const cutEmoji = normalizeSearchTerm(`${"a".repeat(249)}🌸`);
    expect(cutEmoji).toBe("a".repeat(249));
    for (const raw of ["o'hara & 100%_[x]", "🌸 hoa", "'".repeat(300), "ồ".repeat(300)]) {
      expect(() => getProductsQueryOptions({ search: normalizeSearchTerm(raw) })).not.toThrow();
    }
  });
  it("keeps navigation entries immutable and unique", () => {
    const entries = [...STOREFRONT_LINKS, ...ACCOUNT_LINKS];
    expect(Object.isFrozen(STOREFRONT_LINKS)).toBe(true);
    expect(Object.isFrozen(ACCOUNT_LINKS)).toBe(true);
    expect(entries.every(Object.isFrozen)).toBe(true);
    expect(new Set(entries.map(({ href }) => href)).size).toBe(entries.length);
  });
});
