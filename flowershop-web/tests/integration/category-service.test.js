// @vitest-environment node
import assert from "node:assert/strict";
import { afterEach, it, vi } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { createBackendClient } from "@/lib/api/backend-transport";
import { handlePublicBff } from "@/lib/api/public-bff";
import {
  getCategoriesQueryOptions,
  getCategoryBySlugQueryOptions,
} from "@/features/categories/category-service";

const origin = "https://localhost:7221";
const frontend = "http://localhost:3000";
const id = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const category = {
  Id: id,
  Name: "Hoa hồng",
  Slug: "hoa-hong",
  Description: "Danh mục sản phẩm hồng.",
  CreatedAt: "2026-12-01T08:30:00Z",
  UpdatedAt: null,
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

it("loads and maps category pages through the browser client and public BFF", async () => {
  let upstreamCalls = 0;
  installBff(async (url, init) => {
    upstreamCalls++;
    assert.equal(url.pathname, "/odata/v1/Categories");
    assert.equal(url.searchParams.get("$top"), "20");
    assert.equal(url.searchParams.get("$skip"), "0");
    assert.equal(url.searchParams.get("$count"), "true");
    assert.equal(url.searchParams.get("$orderby"), "Name asc,Id asc");
    assert.equal(init.headers.has("Authorization"), false);
    return Response.json({ value: [category], "@odata.count": 1 });
  });

  const options = getCategoriesQueryOptions();
  const result = await options.queryFn({ signal: AbortSignal.timeout(5000) });
  assert.equal(upstreamCalls, 1);
  assert.equal(result.items[0].name, "Hoa hồng");
  assert.equal(result.totalCount, 1);
});

it("resolves a category slug and then loads its canonical OData detail endpoint", async () => {
  const requests = [];
  installBff(async (url, init) => {
    requests.push(url.pathname);
    assert.equal(init.headers.has("Authorization"), false);
    if (url.pathname === "/odata/v1/Categories") {
      assert.equal(url.searchParams.get("$filter"), "Slug eq 'hoa-o''brien'");
      assert.equal(url.searchParams.get("$top"), "1");
      return Response.json({ value: [category], "@odata.count": 1 });
    }
    assert.equal(url.pathname, `/odata/v1/Categories(${id})`);
    return Response.json(category);
  });

  const options = getCategoryBySlugQueryOptions("hoa-o'brien");
  const result = await options.queryFn({ signal: AbortSignal.timeout(5000) });
  assert.deepEqual(requests, ["/odata/v1/Categories", `/odata/v1/Categories(${id})`]);
  assert.equal(result.id, id);
  assert.equal(result.name, "Hoa hồng");
});

it("maps an empty slug lookup to null without requesting a detail record", async () => {
  let upstreamCalls = 0;
  installBff(async () => {
    upstreamCalls++;
    return Response.json({ value: [], "@odata.count": 0 });
  });

  const options = getCategoryBySlugQueryOptions("khong-ton-tai");
  const result = await options.queryFn({ signal: AbortSignal.timeout(5000) });
  assert.equal(result, null);
  assert.equal(upstreamCalls, 1);
});

it("normalizes rejected category queries without exposing upstream details", async () => {
  installBff(async () =>
    Response.json({ error: { message: "private SQL and OData details" } }, { status: 400 }),
  );

  const options = getCategoriesQueryOptions();
  await assert.rejects(
    options.queryFn({ signal: AbortSignal.timeout(5000) }),
    (error) =>
      error instanceof ApiError &&
      error.code === "ODATA_QUERY_INVALID" &&
      !error.message.includes("private SQL"),
  );
});
