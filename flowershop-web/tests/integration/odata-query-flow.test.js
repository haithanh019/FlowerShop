// @vitest-environment node
import assert from "node:assert/strict";
import { it } from "vitest";
import { buildODataPageQuery, buildODataQuery } from "@/lib/odata/odata-query";
import { createBackendClient } from "@/lib/api/backend-transport";
import { buildPublicBffPath } from "@/lib/api/request-path";
import { handlePublicBff } from "@/lib/api/public-bff";
import { requestPublicApi } from "@/lib/api/public-client";

const origin = "https://localhost:7221";
const key = "products.list";

it("transports a structured public query through the browser client and BFF without double encoding", async () => {
  const query = buildODataPageQuery(key, {
    filters: [{ field: "Name", operator: "contains", value: "O'Brien & Hoa" }],
    orderBy: [{ field: "Price", direction: "asc" }],
  });
  let upstreamCalls = 0;
  const client = createBackendClient(origin, {
    fetchImpl: async (url, init) => {
      upstreamCalls++;
      assert.equal(url.pathname, "/odata/v1/Products");
      assert.equal(url.searchParams.get("$filter"), "contains(Name,'O''Brien & Hoa')");
      assert.equal(url.searchParams.get("$top"), "20");
      assert.equal(url.searchParams.get("$count"), "true");
      assert.equal(url.searchParams.get("$orderby"), "Price asc");
      assert.equal(init.headers.has("Authorization"), false);
      return Response.json({ value: [], "@odata.count": 0 });
    },
  });
  const result = await requestPublicApi(
    key,
    { query },
    {
      fetchImpl: (path, init) =>
        handlePublicBff(new Request(`http://localhost:3000${path}`, init), [key], () => client),
    },
  );
  assert.deepEqual(result.data, { value: [], "@odata.count": 0 });
  assert.equal(upstreamCalls, 1);
});

it("uses admin schema through server transport while the public BFF remains closed", async () => {
  const query = buildODataQuery("adminProducts.list", {
    filters: [{ field: "IsActive", operator: "eq", value: false }],
    orderBy: [{ field: "StockQuantity", direction: "desc" }],
  });
  assert.throws(() => buildPublicBffPath("adminProducts.list", {}, query));
  const client = createBackendClient(origin, {
    fetchImpl: async (url, init) => {
      assert.equal(url.pathname, "/odata/v1/AdminProducts");
      assert.equal(url.searchParams.get("$filter"), "IsActive eq false");
      assert.equal(url.searchParams.get("$orderby"), "StockQuantity desc");
      assert.equal(init.headers.get("Authorization"), "Bearer test-token");
      return Response.json({ value: [] });
    },
  });
  assert.equal(
    (await client.request("adminProducts.list", { query, accessToken: "test-token" })).status,
    200,
  );
});

it("retains filter and pagination options when the BFF rewrites an allowed nextLink", async () => {
  const query = buildODataQuery(key, {
    filters: [{ field: "Name", operator: "contains", value: "O'Brien" }],
    top: 40,
  });
  const next = new URL("/odata/v1/Products", origin);
  next.search = new URLSearchParams({ ...query, $skip: 20, $top: 20 });
  const client = createBackendClient(origin, {
    fetchImpl: async () => Response.json({ value: [], "@odata.nextLink": next.href }),
  });
  const path = buildPublicBffPath(key, {}, query);
  const response = await handlePublicBff(
    new Request(`http://localhost:3000${path}`),
    [key],
    () => client,
  );
  const link = new URL((await response.json())["@odata.nextLink"], "http://localhost:3000");
  assert.equal(link.pathname, "/api/bff/products.list");
  assert.equal(link.searchParams.get("$filter"), query.$filter);
  assert.equal(link.searchParams.get("$skip"), "20");
  assert.equal(link.searchParams.get("$top"), "20");
});

it("normalizes backend OData rejection without exposing raw exception details", async () => {
  const query = buildODataQuery(key, { top: 10 });
  const client = createBackendClient(origin, {
    fetchImpl: async () =>
      Response.json({ error: { message: "private backend details" } }, { status: 400 }),
  });
  await assert.rejects(
    requestPublicApi(
      key,
      { query },
      {
        fetchImpl: (path, init) =>
          handlePublicBff(new Request(`http://localhost:3000${path}`, init), [key], () => client),
      },
    ),
    (error) =>
      error.code === "ODATA_QUERY_INVALID" && !error.message.includes("private backend details"),
  );
});
