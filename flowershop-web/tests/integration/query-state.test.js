// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClient } from "@/lib/query/query-client";
import { invalidatePublicEndpoint, publicQueryOptions } from "@/lib/query/public-query";
import { buildODataPageQuery } from "@/lib/odata/odata-query";

let client;
let fetchMock;
const response = (value = []) => Response.json({ value });

beforeEach(() => {
  client = createQueryClient();
  fetchMock = vi.fn(async () => response());
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  client.clear();
  vi.unstubAllGlobals();
});

describe("public query state", () => {
  it("deduplicates concurrent requests for the same query key", async () => {
    const options = publicQueryOptions("products.list");
    const results = await Promise.all([client.fetchQuery(options), client.fetchQuery(options)]);
    expect(results).toEqual([{ value: [] }, { value: [] }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reuses fresh data and fetches different pages separately", async () => {
    const first = publicQueryOptions("products.list", {
      query: buildODataPageQuery("products.list", { page: 1, pageSize: 12 }),
    });
    const second = publicQueryOptions("products.list", {
      query: buildODataPageQuery("products.list", { page: 2, pageSize: 12 }),
    });
    await client.fetchQuery(first);
    await client.fetchQuery(first);
    await client.fetchQuery(second);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain("%24skip=12");
  });

  it("invalidates an endpoint family without invalidating other endpoints", async () => {
    const a = publicQueryOptions("products.list", { query: { $top: 1 } });
    const b = publicQueryOptions("products.list", { query: { $top: 2 } });
    const c = publicQueryOptions("categories.list");
    await Promise.all([a, b, c].map((options) => client.fetchQuery(options)));
    await invalidatePublicEndpoint(client, "products.list");
    expect(client.getQueryState(a.queryKey).isInvalidated).toBe(true);
    expect(client.getQueryState(b.queryKey).isInvalidated).toBe(true);
    expect(client.getQueryState(c.queryKey).isInvalidated).toBe(false);
    await client.fetchQuery(a);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("keeps normalized rate-limit errors and does not retry", async () => {
    fetchMock.mockResolvedValue(
      new Response(null, { status: 429, headers: { "Retry-After": "15" } }),
    );
    await expect(client.fetchQuery(publicQueryOptions("products.list"))).rejects.toMatchObject({
      name: "ApiError",
      status: 429,
      retryAfter: 15,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry network errors", async () => {
    fetchMock.mockRejectedValue(new Error("private transport detail"));
    await expect(client.fetchQuery(publicQueryOptions("products.list"))).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("forwards cancellation to fetch and does not retry", async () => {
    let receivedSignal;
    fetchMock.mockImplementation((_url, { signal }) => {
      receivedSignal = signal;
      return new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    });
    const options = publicQueryOptions("products.list");
    const pending = client.fetchQuery(options);
    const settled = pending.catch((error) => error);
    await vi.waitFor(() => expect(receivedSignal).toBeDefined());
    await client.cancelQueries({ queryKey: options.queryKey });
    expect(receivedSignal.aborted).toBe(true);
    expect(await settled).toBeInstanceOf(Error);
    expect(client.getQueryState(options.queryKey).fetchStatus).toBe("idle");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("snapshots route and query inputs before fetching", async () => {
    const params = { key: "8a4aa123-9912-4393-b07c-5fd7de454baa" };
    const query = new URLSearchParams("$top=1");
    const detail = publicQueryOptions("products.detail", { params });
    const list = publicQueryOptions("products.list", { query });
    params.key = "27a73a62-e2cc-431e-8b12-cc54c387b800";
    query.set("$top", "99");
    await client.fetchQuery(detail);
    await client.fetchQuery(list);
    expect(fetchMock.mock.calls[0][0]).toBe(detail.queryKey[2]);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/bff/products.list?%24top=1");
  });
});
