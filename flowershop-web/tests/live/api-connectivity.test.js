import { beforeAll, describe, expect, it } from "vitest";
import { parseServerEnv } from "@/lib/config/env-validation";
import { buildODataQuery, buildODataPageQuery } from "@/lib/odata/odata-query";
import { requestPublicApi } from "@/lib/api/public-client";
import { buildBackendUrl, buildPublicBffPath } from "@/lib/api/request-path";
import { getPagination } from "@/utils/pagination";

const frontend = "http://127.0.0.1:3100";
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let backend;
let productPromise;

function validateLocalBackend() {
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
    throw new Error("TLS certificate validation must remain enabled");
  }
  const { backendApiUrl } = parseServerEnv({ ...process.env, NODE_ENV: "production" });
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(backendApiUrl).hostname)) {
    throw new Error("Live audit requires a local HTTPS backend; remote targets are prohibited");
  }
  return backendApiUrl;
}

function get(url) {
  return fetch(url, {
    method: "GET",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    headers: { Accept: "application/json, application/xml, text/plain" },
  });
}

// The production browser client builds relative BFF paths. Resolve them only to the local FE.
function localFetch(path, init) {
  if (typeof path !== "string" || !path.startsWith("/api/bff/")) {
    throw new Error("Unexpected BFF request path");
  }
  const url = new URL(path, frontend);
  if (url.origin !== frontend || !url.pathname.startsWith("/api/bff/")) {
    throw new Error("Unexpected BFF request origin");
  }
  return fetch(url, init);
}

async function publicData(key, options) {
  const result = await requestPublicApi(key, options, { fetchImpl: localFetch });
  expect(result.status).toBe(200);
  return result.data;
}

async function json200(url) {
  const response = await get(url);
  expect(response.status).toBe(200);
  return response.json();
}

function collection(data) {
  expect(Array.isArray(data.value)).toBe(true);
  expect(Number.isSafeInteger(data["@odata.count"])).toBe(true);
  expect(data["@odata.count"]).toBeGreaterThanOrEqual(0);
  expect(Object.hasOwn(data, "@odata.context")).toBe(false);
  return data.value;
}

function assertPublicProduct(value) {
  expect(value.Id).toMatch(GUID);
  expect(typeof value.Name).toBe("string");
  expect(typeof value.Slug).toBe("string");
  expect(value.CategoryId).toMatch(GUID);
  expect(typeof value.Price).toBe("number");
  expect(value.Price).toBeGreaterThan(0);
  expect(typeof value.IsInStock).toBe("boolean");
  expect(Number.isInteger(value.ReviewCount)).toBe(true);
  for (const field of ["StockQuantity", "IsActive", "stockQuantity", "isActive"]) {
    expect(value).not.toHaveProperty(field);
  }
}

// Cache the fixture lookup, not a mutable result of another test. Each test can run alone.
function getProduct() {
  productPromise ??= (async () => {
    const query = buildODataPageQuery("products.list", {
      pageSize: 1,
      orderBy: [{ field: "Id" }],
    });
    const data = await publicData("products.list", { query });
    const items = collection(data);
    expect(
      items.length,
      "Create an active product through the existing local Admin API before this gate",
    ).toBe(1);
    assertPublicProduct(items[0]);
    return items[0];
  })();
  return productPromise;
}

describe("local backend and BFF connectivity", () => {
  beforeAll(() => {
    backend = validateLocalBackend();
  });

  it("connects to backend liveness, database readiness and OData metadata", async () => {
    const responses = await Promise.all([
      get(new URL("/health/live", backend)),
      get(new URL("/health/ready", backend)),
      get(new URL("/odata/v1/$metadata", backend)),
    ]);
    for (const response of responses) expect(response.status).toBe(200);
    const metadata = await responses[2].text();
    for (const name of ["Products", "Categories", "AdminProducts"]) {
      expect(metadata).toMatch(new RegExp(`<EntitySet\\b[^>]*\\bName="${name}"`));
    }
    await Promise.all(responses.slice(0, 2).map((response) => response.text()));
  });

  it("loads the public products list through the real HTTP client and BFF", async () => {
    const product = await getProduct();
    const direct = await json200(buildBackendUrl(backend, "products.detail", { key: product.Id }));
    expect(direct.Id).toBe(product.Id);
    expect(direct.Name).toBe(product.Name);
  });

  it("loads the category list and detail and product detail", async () => {
    const product = await getProduct();
    const query = buildODataPageQuery("categories.list", {
      pageSize: 1,
      filters: [{ field: "Id", operator: "eq", value: product.CategoryId }],
    });
    const items = collection(await publicData("categories.list", { query }));
    expect(items.length, "Product must belong to a visible category").toBe(1);
    const category = items[0];
    expect(category.Id).toBe(product.CategoryId);
    expect(typeof category.Name).toBe("string");
    const detail = await publicData("categories.detail", { params: { key: category.Id } });
    expect(detail.Id).toBe(category.Id);
    const productDetail = await publicData("products.detail", { params: { key: product.Id } });
    assertPublicProduct(productDetail);
    expect(productDetail.Id).toBe(product.Id);
  });

  it("loads public product images, reviews and rating summary with REST casing", async () => {
    const product = await getProduct();
    const params = { productId: product.Id };
    const images = await publicData("products.images", { params });
    expect(Array.isArray(images)).toBe(true);
    for (const image of images) {
      expect(image.id).toMatch(GUID);
      expect(image.productId).toBe(product.Id);
      expect(typeof image.imageUrl).toBe("string");
      expect(typeof image.isPrimary).toBe("boolean");
    }
    const reviews = await publicData("products.reviews", {
      params,
      query: { page: 1, pageSize: 10 },
    });
    expect(Array.isArray(reviews.items)).toBe(true);
    expect(reviews.page).toBe(1);
    expect(reviews.pageSize).toBe(10);
    expect(Number.isSafeInteger(reviews.totalCount)).toBe(true);
    for (const review of reviews.items) {
      expect(review.reviewId).toMatch(GUID);
      expect(review.rating).toBeGreaterThanOrEqual(1);
      expect(review.rating).toBeLessThanOrEqual(5);
      expect(typeof review.reviewerLabel).toBe("string");
    }
    const summary = await publicData("products.reviewSummary", { params });
    expect(summary.productId).toBe(product.Id);
    const counts = [
      "oneStarCount",
      "twoStarCount",
      "threeStarCount",
      "fourStarCount",
      "fiveStarCount",
    ].map((key) => summary[key]);
    expect(counts.every((n) => Number.isSafeInteger(n) && n >= 0)).toBe(true);
    expect(summary.reviewCount).toBe(counts.reduce((sum, n) => sum + n, 0));
    if (summary.reviewCount === 0) expect(summary.averageRating).toBeNull();
  });

  it("executes structured filters, ordering, selection and pagination", async () => {
    const product = await getProduct();
    const query = buildODataPageQuery("products.list", {
      pageSize: 12,
      filters: [
        { field: "Id", operator: "eq", value: product.Id },
        { field: "Name", operator: "contains", value: "'" },
      ],
      join: "or",
      orderBy: [{ field: "Price", direction: "desc" }, { field: "Id" }],
      select: ["Id", "Name", "Price"],
    });
    const data = await publicData("products.list", { query });
    const items = collection(data);
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThanOrEqual(12);
    for (const item of items) {
      expect(item.Id).toMatch(GUID);
      expect(typeof item.Name).toBe("string");
      expect(typeof item.Price).toBe("number");
      expect(item).not.toHaveProperty("StockQuantity");
    }
    const pagination = getPagination({ pageSize: 12, totalCount: data["@odata.count"] });
    expect(pagination.totalPages).toBeGreaterThan(0);
    const second = await publicData("products.list", {
      query: buildODataPageQuery("products.list", {
        page: 2,
        pageSize: 1,
        orderBy: [{ field: "Id" }],
      }),
    });
    expect(collection(second).length).toBeLessThanOrEqual(1);
  });

  it("checks server-driven pagination and safe nextLink when the catalog exceeds 20 items", async () => {
    const query = buildODataQuery("products.list", {
      top: 21,
      count: true,
      orderBy: [{ field: "Id" }],
    });
    const data = await publicData("products.list", { query });
    const items = collection(data);
    expect(items.length).toBeLessThanOrEqual(20);
    if (data["@odata.count"] <= 20) {
      expect(Object.hasOwn(data, "@odata.nextLink")).toBe(false);
      console.info("Continuation not exercised: catalog contains at most 20 products.");
      return;
    }
    expect(items).toHaveLength(20);
    const link = data["@odata.nextLink"];
    expect(typeof link).toBe("string");
    expect(link.startsWith("/api/bff/products.list?")).toBe(true);
    const url = new URL(link, frontend);
    expect(url.origin).toBe(frontend);
    expect(url.pathname).toBe("/api/bff/products.list");
    const next = await json200(url);
    expect(Array.isArray(next.value)).toBe(true);
    expect(next.value).toHaveLength(1);
    expect(items.some((item) => item.Id === next.value[0].Id)).toBe(false);
  });

  it("blocks protected routes, malformed requests and unsupported query options", async () => {
    const probes = [
      ["/api/bff/cart.get", 404],
      ["/api/bff/adminProducts.list", 404],
      ["/api/bff/auth.login", 404],
      ["/api/bff/products.detail/bad-id", 400],
      ["/api/bff/products.list?%24expand=Images", 400],
      ["/api/bff/products.list?%24top=1&%24top=2", 400],
    ];
    for (const [path, status] of probes) {
      const response = await get(new URL(path, frontend));
      expect(response.status).toBe(status);
      expect((await response.json()).status).toBe(status);
    }
    for (const key of ["cart.get", "adminProducts.list"]) {
      const response = await get(buildBackendUrl(backend, key));
      expect(response.status).toBe(401);
      await response.arrayBuffer();
    }
  });

  it("normalizes a real rejected OData request and does not expose raw upstream errors", async () => {
    const path = buildPublicBffPath("products.list", {}, { $top: 101 });
    const response = await get(new URL(path, frontend));
    expect(response.status).toBe(400);
    const error = await response.json();
    expect(error.status).toBe(400);
    expect(["ODATA_QUERY_INVALID", "BACKEND_REQUEST_FAILED", "VALIDATION_FAILED"]).toContain(
      error.code,
    );
    for (const key of ["detail", "title", "error", "stack", "traceId", "@odata.context"]) {
      expect(Object.hasOwn(error, key)).toBe(false);
    }
    await expect(publicData("products.list", { query: { $top: 101 } })).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
    });
  });
});
