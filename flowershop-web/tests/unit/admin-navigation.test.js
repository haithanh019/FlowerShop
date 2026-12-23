// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ADMIN_LINKS } from "@/constants/admin-navigation";
import { isActiveAdminPath } from "@/utils/admin-navigation";

describe("admin navigation", () => {
  it("has seven unique immutable admin routes", () => {
    expect(ADMIN_LINKS.map(({ href }) => href)).toEqual([
      "/admin",
      "/admin/orders",
      "/admin/products",
      "/admin/messages",
      "/admin/categories",
      "/admin/vouchers",
      "/admin/reviews",
    ]);
    expect(Object.isFrozen(ADMIN_LINKS)).toBe(true);
    expect(ADMIN_LINKS.every(Object.isFrozen)).toBe(true);
  });
  it("matches the dashboard exactly", () => {
    expect(isActiveAdminPath("/admin", "/admin")).toBe(true);
    expect(isActiveAdminPath("/admin/products", "/admin")).toBe(false);
  });
  it("matches nested feature paths but not ambiguous prefixes", () => {
    expect(isActiveAdminPath("/admin/products/abc", "/admin/products")).toBe(true);
    expect(isActiveAdminPath("/admin/products-old", "/admin/products")).toBe(false);
    expect(isActiveAdminPath("/products", "/admin/products")).toBe(false);
    expect(isActiveAdminPath(null, "/admin/products")).toBe(false);
  });
});
