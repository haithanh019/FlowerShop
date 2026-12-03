// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createBackendClient } from "@/lib/api/backend-transport";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import {
  buildBackendUrl,
  buildPublicBffPath,
  buildQuery,
  isPublicReadEndpoint,
} from "@/lib/api/request-path";
import { requestPublicApi } from "@/lib/api/public-client";

const origin = "https://localhost:7221";
const id = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const json = (data, status = 200) => Response.json(data, { status });

function mockClient(response) {
  const fetchImpl = vi.fn(async () => response);
  return { fetchImpl, client: createBackendClient(origin, { fetchImpl }) };
}

describe("request paths", () => {
  it("allows exactly the seven public GET endpoints in the contract", () => {
    const expected = Object.keys(API_ENDPOINTS).filter(
      (key) => API_ENDPOINTS[key].role === "Public" && API_ENDPOINTS[key].method === "GET",
    );
    expect(expected).toHaveLength(7);
    expect(Object.keys(API_ENDPOINTS).filter(isPublicReadEndpoint)).toEqual(expected);
  });

  it("encodes OData queries without changing their values", () => {
    const url = buildBackendUrl(
      origin,
      "products.list",
      {},
      { $filter: "Name eq 'Red rose'", $top: 5 },
    );
    expect(url.origin).toBe(origin);
    expect(url.pathname).toBe("/odata/v1/Products");
    expect(url.searchParams.get("$filter")).toBe("Name eq 'Red rose'");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  it("rejects unsupported and duplicate query names", () => {
    expect(() => buildQuery("products.list", { $expand: "Images" })).toThrow();
    expect(() => buildQuery("products.list", new URLSearchParams("$top=1&$top=2"))).toThrow();
  });

  it("rejects invalid values and oversized queries", () => {
    expect(() => buildQuery("products.list", { $top: NaN })).toThrow();
    expect(() => buildQuery("products.list", { $filter: "x".repeat(4097) })).toThrow();
  });

  it("builds a same-origin BFF detail route", () => {
    expect(buildPublicBffPath("products.detail", { key: id })).toBe(
      `/api/bff/products.detail/${id}`,
    );
  });

  it("rejects unavailable endpoints and invalid GUIDs", () => {
    expect(() => buildPublicBffPath("auth.login")).toThrow();
    expect(() => buildPublicBffPath("cart.get")).toThrow();
    expect(() => buildPublicBffPath("products.detail", { key: "../admin" })).toThrow();
  });
});

describe("backend transport", () => {
  it("sends GET with no body, no auth header and no redirect or cache", async () => {
    const { client, fetchImpl } = mockClient(json({ value: [] }));
    expect(await client.request("products.list")).toEqual({
      status: 200,
      data: { value: [] },
      retryAfter: null,
    });
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url.href).toBe(`${origin}/odata/v1/Products`);
    expect(options.method).toBe("GET");
    expect(options.headers.has("Authorization")).toBe(false);
    expect(options.body).toBeUndefined();
    expect(options.redirect).toBe("error");
    expect(options.cache).toBe("no-store");
  });

  it("serializes JSON and attaches only an explicitly provided token", async () => {
    const { client, fetchImpl } = mockClient(json({ orderId: id }, 201));
    const body = { checkoutRequestId: id, shippingAddressId: id, paymentMethod: 1 };
    expect(
      (await client.request("orders.checkout", { body, accessToken: "test-token" })).status,
    ).toBe(201);
    const [, options] = fetchImpl.mock.calls[0];
    expect(options.method).toBe("POST");
    expect(options.headers.get("Authorization")).toBe("Bearer test-token");
    expect(options.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(options.body)).toEqual(body);
  });

  it("handles checkout replay with status 200", async () => {
    const { client } = mockClient(json({ isReplay: true }));
    expect(
      (await client.request("orders.checkout", { body: {}, accessToken: "test-token" })).data
        .isReplay,
    ).toBe(true);
  });

  it("rejects a protected request without a token before fetch", async () => {
    const { client, fetchImpl } = mockClient(json({}));
    await expect(client.request("cart.get")).rejects.toThrow("access token");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects body mismatch before fetch", async () => {
    const { client, fetchImpl } = mockClient(json({}));
    await expect(client.request("products.list", { body: {} })).rejects.toThrow();
    await expect(client.request("auth.login")).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("passes FormData without setting the multipart boundary", async () => {
    const { client, fetchImpl } = mockClient(json({}, 201));
    const body = new FormData();
    body.append("file", new Blob(["test"], { type: "image/png" }), "test.png");
    await client.request("adminProducts.uploadImage", {
      params: { productId: id },
      body,
      accessToken: "test-token",
    });
    const [, options] = fetchImpl.mock.calls[0];
    expect(options.body).toBe(body);
    expect(options.headers.has("Content-Type")).toBe(false);
  });

  it("rejects multipart without the file field", async () => {
    const { client, fetchImpl } = mockClient(json({}, 201));
    await expect(
      client.request("adminProducts.uploadImage", {
        params: { productId: id },
        body: new FormData(),
        accessToken: "test-token",
      }),
    ).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns 204 without reading a JSON body", async () => {
    const response = new Response(null, { status: 204 });
    const read = vi.spyOn(response, "json");
    const { client } = mockClient(response);
    expect(
      await client.request("cart.removeItem", {
        params: { cartItemId: id },
        accessToken: "test-token",
      }),
    ).toEqual({ status: 204, data: null, retryAfter: null });
    expect(read).not.toHaveBeenCalled();
  });

  it("returns HTTP errors and supports an empty rate-limit response", async () => {
    const { client } = mockClient(
      new Response(null, { status: 429, headers: { "Retry-After": "15" } }),
    );
    expect(await client.request("products.list")).toEqual({
      status: 429,
      data: null,
      retryAfter: "15",
    });
  });

  it("rejects an unexpected successful status", async () => {
    const { client } = mockClient(json({}, 201));
    await expect(client.request("products.list")).rejects.toMatchObject({
      code: "UNEXPECTED_SUCCESS_STATUS",
    });
  });

  it("rejects malformed success JSON", async () => {
    const { client } = mockClient(
      new Response("invalid", { headers: { "Content-Type": "application/json" } }),
    );
    await expect(client.request("products.list")).rejects.toMatchObject({
      code: "INVALID_JSON_RESPONSE",
    });
  });

  it("rejects non-JSON success responses", async () => {
    const { client } = mockClient(new Response("html"));
    await expect(client.request("products.list")).rejects.toMatchObject({
      code: "INVALID_JSON_RESPONSE",
    });
  });

  it("does not expose raw network errors", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("private upstream details");
    });
    const client = createBackendClient(origin, { fetchImpl });
    await expect(client.request("products.list")).rejects.toMatchObject({
      code: "NETWORK_ERROR",
      message: "NETWORK_ERROR",
    });
  });

  it("times out requests without retrying", async () => {
    const fetchImpl = vi.fn(
      (_, { signal }) =>
        new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        }),
    );
    const client = createBackendClient(origin, { fetchImpl, timeoutMs: 10 });
    await expect(client.request("products.list")).rejects.toMatchObject({
      code: "REQUEST_TIMEOUT",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not follow a redirect response", async () => {
    const { client } = mockClient(
      new Response(null, { status: 302, headers: { Location: "https://example.com" } }),
    );
    await expect(client.request("products.list")).rejects.toMatchObject({
      code: "INVALID_UPSTREAM_STATUS",
    });
  });
});

describe("public browser client", () => {
  it("requests only a relative BFF path", async () => {
    const fetchImpl = vi.fn(async () => json({ value: [] }));
    await requestPublicApi("products.list", { query: { $top: 1 } }, { fetchImpl });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("/api/bff/products.list?%24top=1");
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("omit");
  });
});
