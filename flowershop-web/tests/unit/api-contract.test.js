// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { API_ENDPOINTS, buildEndpointPath, getEndpoint } from "@/lib/api/endpoints";

const manifestUrl = new URL("../../../docs/backend-api-contract.json", import.meta.url);
const guid = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const imageId = "27a73a62-e2cc-431e-8b12-cc54c387b800";
const signature = ({ method, path }) => `${method} ${path}`;

function sortedActions(actions) {
  return [...actions].sort((a, b) => signature(a).localeCompare(signature(b)));
}

describe("Backend API contract", () => {
  const actions = Object.values(API_ENDPOINTS);

  it("matches every backend manifest action and all contract metadata", () => {
    const manifest = JSON.parse(readFileSync(manifestUrl, "utf8"));

    expect(sortedActions(actions)).toEqual(sortedActions(manifest));
  });

  it("contains exactly 84 unique method and path combinations", () => {
    expect(actions).toHaveLength(84);
    expect(new Set(actions.map(signature)).size).toBe(84);
  });

  it("preserves role and protocol counts", () => {
    expect(actions.filter((action) => action.role === "Public")).toHaveLength(13);
    expect(actions.filter((action) => action.role === "Customer")).toHaveLength(36);
    expect(actions.filter((action) => action.role === "Admin")).toHaveLength(35);
    expect(actions.filter((action) => action.protocol === "REST")).toHaveLength(78);
    expect(actions.filter((action) => action.protocol === "OData")).toHaveLength(6);
  });

  it("keeps checkout replay and no-content success codes", () => {
    expect(getEndpoint("orders.checkout").success).toEqual([200, 201]);
    expect(getEndpoint("cart.addItem").success).toEqual([204]);
    expect(getEndpoint("cart.addItem").response).toBeNull();
  });

  it("distinguishes public and admin product reads and multipart uploads", () => {
    expect(getEndpoint("products.list")).toMatchObject({ role: "Public", protocol: "OData" });
    expect(getEndpoint("adminProducts.list")).toMatchObject({ role: "Admin", protocol: "OData" });
    expect(getEndpoint("adminProducts.uploadImage")).toMatchObject({
      role: "Admin",
      protocol: "REST",
      request: "multipart:file",
    });
  });

  it("makes registry metadata immutable", () => {
    expect(Object.isFrozen(API_ENDPOINTS)).toBe(true);
    expect(Object.isFrozen(getEndpoint("products.list"))).toBe(true);
    expect(Object.isFrozen(getEndpoint("products.list").query)).toBe(true);
    expect(Object.isFrozen(getEndpoint("orders.checkout").success)).toBe(true);
  });
});

describe("Backend endpoint paths", () => {
  it("returns static paths", () => {
    expect(buildEndpointPath("auth.login")).toBe("/api/auth/login");
  });

  it("substitutes REST route parameters", () => {
    expect(buildEndpointPath("cart.updateItem", { cartItemId: guid })).toBe(
      `/api/cart/items/${guid}`,
    );
  });

  it("preserves OData parentheses", () => {
    expect(buildEndpointPath("products.detail", { key: guid })).toBe(`/odata/v1/Products(${guid})`);
  });

  it("substitutes multiple GUID parameters", () => {
    expect(buildEndpointPath("adminProducts.setPrimaryImage", { productId: guid, imageId })).toBe(
      `/api/products/${guid}/images/${imageId}/primary`,
    );
  });

  it("rejects missing, invalid and injected route parameters", () => {
    expect(() => buildEndpointPath("products.detail")).toThrow(/missing GUID/);
    expect(() => buildEndpointPath("products.detail", { key: "../admin" })).toThrow(/invalid/i);
    expect(() => buildEndpointPath("products.detail", { key: `${guid}?x=1` })).toThrow(/invalid/i);
    expect(() => buildEndpointPath("products.detail", { key: `${guid}\n` })).toThrow(/invalid/i);
  });

  it("rejects unexpected parameters and unknown endpoint keys", () => {
    expect(() => buildEndpointPath("auth.login", { id: guid })).toThrow(/Unexpected/);
    expect(() => getEndpoint("auth.refresh")).toThrow(/Unknown/);
    expect(() => getEndpoint("toString")).toThrow(/Unknown/);
    expect(() => buildEndpointPath("auth.login", null)).toThrow(/object/);
  });
});
