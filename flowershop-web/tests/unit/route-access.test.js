import { describe, expect, it } from "vitest";
import { loginReturnTo, ROUTE_ROLES, routeRedirect, safeReturnTo } from "@/lib/auth/route-access";

describe("protected route decisions", () => {
  it("preserves only exact protected paths", () => {
    for (const path of Object.keys(ROUTE_ROLES)) expect(safeReturnTo(path)).toBe(path);
  });
  it("accepts an order page only with an exact order id", () => {
    const path = "/orders/60000001-0000-4000-8000-000000000001";
    expect(safeReturnTo(path)).toBe(path);
    expect(routeRedirect(path, null)).toBe(`/login?next=${encodeURIComponent(path)}`);
    expect(routeRedirect(path, { role: "Customer" })).toBeNull();
    expect(routeRedirect(path, { role: "Admin" })).toBe("/forbidden");
    for (const value of [`${path}/`, `${path}?x=1`, `${path}\n`, "/orders/1", "/orders/../admin"]) {
      expect(safeReturnTo(value)).toBeNull();
    }
  });
  it("accepts an admin order page for administrators only", () => {
    const path = "/admin/orders/60000001-0000-4000-8000-000000000001";
    for (const value of [
      path.replace("orders", "vouchers"),
      path.replace("orders", "products"),
      "/admin/products/new",
    ]) {
      expect(routeRedirect(value, { role: "Customer" })).toBe("/forbidden");
      expect(routeRedirect(value, { role: "Admin" })).toBeNull();
    }
    expect(routeRedirect(path, { role: "Admin" })).toBeNull();
    expect(routeRedirect(path, { role: "Customer" })).toBe("/forbidden");
    expect(safeReturnTo(path.replace("orders", "categories"))).toBeNull();
  });
  it("rejects external, encoded, malformed and unknown destinations", () => {
    for (const value of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "%2Fadmin",
      "/admin?x=1",
      "/admin#x",
      "/admin/",
      "/administrator",
      "/login",
      "constructor",
      ["/admin"],
      null,
      undefined,
    ]) {
      expect(safeReturnTo(value)).toBeNull();
    }
  });
  it("returns to a product page after signing in, and never elsewhere", () => {
    for (const path of ["/products/bo-hong", "/products/hoa-c%C6%B0%E1%BB%9Bi", "/cart"]) {
      expect(loginReturnTo(path)).toBe(path);
    }
    for (const value of [
      "/products/",
      "/products/a/b",
      "/products/a%2fb",
      "/products/%2E%2E",
      "/products/%5Cevil",
      "/products/a?x=1",
      "//products/a",
      ["/products/a"],
    ]) {
      expect(loginReturnTo(value)).toBeNull();
    }
    expect(safeReturnTo("/products/bo-hong")).toBeNull();
  });
  it("sends a guest to login with an exact next destination", () => {
    expect(routeRedirect("/admin/orders", null)).toBe("/login?next=%2Fadmin%2Forders");
  });
  it("allows each matching role", () => {
    for (const [path, role] of Object.entries(ROUTE_ROLES)) {
      expect(routeRedirect(path, { role })).toBeNull();
    }
  });
  it("denies a verified user with the wrong role", () => {
    expect(routeRedirect("/cart", { role: "Admin" })).toBe("/forbidden");
    expect(routeRedirect("/admin/products", { role: "Customer" })).toBe("/forbidden");
    expect(routeRedirect("/admin", { role: "Unknown" })).toBe("/forbidden");
  });
  it("fails closed on an unknown route", () => {
    expect(() => routeRedirect("/unknown", { role: "Admin" })).toThrow(TypeError);
  });
});
