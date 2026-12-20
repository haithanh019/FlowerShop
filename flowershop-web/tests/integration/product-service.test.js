// @vitest-environment node
import assert from "node:assert/strict";
import { afterEach, it, vi } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { createBackendClient } from "@/lib/api/backend-transport";
import { handlePublicBff } from "@/lib/api/public-bff";
import {
  getProductBySlugQueryOptions,
  getProductsQueryOptions,
} from "@/features/products/product-service";

const origin = "https://localhost:7221";
const frontend = "http://localhost:3000";
const id = "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a";
const categoryId = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const product = {
  Id: id,
  Name: "Bó hồng đỏ",
  Slug: "bo-hong-do",
  Description: null,
  Price: 450000,
  CategoryId: categoryId,
  IsInStock: true,
  CreatedAt: "2026-12-01T08:30:00Z",
  AverageRating: null,
  ReviewCount: 0,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function installBff(fetchImpl) {
  const client = createBackendClient(origin, { fetchImpl });
  vi.stubGlobal("fetch", (path, init) => {
    const url = new URL(path, frontend);
    const segments = url.pathname.split("/").slice(3).map(decodeURIComponent);
    return handlePublicBff(new Request(url, init), segments, () => client);
  });
}

it("loads and maps a filtered product page through the browser client and public BFF", async () => {
  let upstreamCalls = 0;
  installBff(async (url, init) => {
    upstreamCalls++;
    assert.equal(url.pathname, "/odata/v1/Products");
    assert.equal(url.searchParams.get("$top"), "20");
    assert.equal(url.searchParams.get("$skip"), "20");
    assert.equal(url.searchParams.get("$count"), "true");
    assert.equal(url.searchParams.get("$orderby"), "Price asc,Id asc");
    assert.equal(
      url.searchParams.get("$filter"),
      `CategoryId eq ${categoryId} and IsInStock eq true`,
    );
    assert.equal(init.headers.has("Authorization"), false);
    return Response.json({ value: [product], "@odata.count": 21 });
  });

  const options = getProductsQueryOptions({
    page: 2,
    categoryId,
    inStock: true,
    sort: "price-asc",
  });
  const result = await options.queryFn({ signal: AbortSignal.timeout(5000) });
  assert.equal(upstreamCalls, 1);
  assert.equal(result.totalCount, 21);
  assert.equal(result.items[0].name, "Bó hồng đỏ");
  assert.equal(result.items[0].averageRating, null);
});

it("resolves a product slug and then loads its canonical OData detail endpoint", async () => {
  const requests = [];
  installBff(async (url, init) => {
    requests.push(url.pathname);
    assert.equal(init.headers.has("Authorization"), false);
    if (url.pathname === "/odata/v1/Products") {
      assert.equal(url.searchParams.get("$filter"), "Slug eq 'bo-hong-do'");
      assert.equal(url.searchParams.get("$top"), "1");
      return Response.json({ value: [product], "@odata.count": 1 });
    }
    assert.equal(url.pathname, `/odata/v1/Products(${id})`);
    return Response.json({ ...product, AverageRating: 4.5, ReviewCount: 2 });
  });

  const options = getProductBySlugQueryOptions("bo-hong-do");
  const result = await options.queryFn({ signal: AbortSignal.timeout(5000) });
  assert.deepEqual(requests, ["/odata/v1/Products", `/odata/v1/Products(${id})`]);
  assert.equal(result.id, id);
  assert.equal(result.averageRating, 4.5);
  assert.equal(result.reviewCount, 2);
});

it("maps an empty product slug lookup to null without requesting a detail record", async () => {
  let upstreamCalls = 0;
  installBff(async () => {
    upstreamCalls++;
    return Response.json({ value: [], "@odata.count": 0 });
  });

  const options = getProductBySlugQueryOptions("khong-ton-tai");
  assert.equal(await options.queryFn({ signal: AbortSignal.timeout(5000) }), null);
  assert.equal(upstreamCalls, 1);
});

it("rejects a malformed upstream product instead of caching it", async () => {
  installBff(async () =>
    Response.json({
      value: [{ ...product, StockQuantity: 5, Price: "450000" }],
      "@odata.count": 1,
    }),
  );

  const options = getProductsQueryOptions();
  await assert.rejects(options.queryFn({ signal: AbortSignal.timeout(5000) }), TypeError);
});

it("normalizes rejected product queries without exposing upstream details", async () => {
  installBff(async () =>
    Response.json({ error: { message: "private SQL and OData details" } }, { status: 400 }),
  );

  const options = getProductsQueryOptions({ search: "hồng" });
  await assert.rejects(
    options.queryFn({ signal: AbortSignal.timeout(5000) }),
    (error) =>
      error instanceof ApiError &&
      error.code === "ODATA_QUERY_INVALID" &&
      !error.message.includes("private SQL"),
  );
});
