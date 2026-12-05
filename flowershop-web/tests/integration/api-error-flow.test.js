// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { createBackendClient } from "@/lib/api/backend-transport";
import { handlePublicBff } from "@/lib/api/public-bff";
import { requestPublicApi } from "@/lib/api/public-client";

const origin = "https://localhost:7221";
function mockFlow(upstream) {
  const fetchImpl = vi.fn(async () => upstream);
  const getClient = () => createBackendClient(origin, { fetchImpl });
  const browserFetch = vi.fn((path, init) =>
    handlePublicBff(
      new Request(`http://localhost:3000${path}`, init),
      ["products.list"],
      getClient,
    ),
  );
  return { fetchImpl, browserFetch, getClient };
}

async function bffResponse(getClient) {
  return handlePublicBff(
    new Request("http://localhost:3000/api/bff/products.list"),
    ["products.list"],
    getClient,
  );
}

describe("API error flow", () => {
  it("preserves the successful public-client transport result", async () => {
    const { browserFetch } = mockFlow(Response.json({ value: [] }));
    expect(await requestPublicApi("products.list", {}, { fetchImpl: browserFetch })).toEqual({
      status: 200,
      data: { value: [] },
      retryAfter: null,
    });
  });

  it("sanitizes MVC field errors at the BFF boundary", async () => {
    const { getClient } = mockFlow(
      Response.json(
        {
          errors: {
            Page: ["private SQL data"],
            "$.Rating": ["secret"],
            unknownSecret: ["private"],
          },
          traceId: "internal",
        },
        { status: 400 },
      ),
    );
    const response = await bffResponse(getClient);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      status: 400,
      code: "VALIDATION_FAILED",
      fields: ["page", "rating"],
    });
  });

  it("throws a localized ApiError for a validation response", async () => {
    const { browserFetch } = mockFlow(
      Response.json({ errors: { Page: ["private"] } }, { status: 400 }),
    );
    const pending = requestPublicApi("products.list", {}, { fetchImpl: browserFetch });
    await expect(pending).rejects.toBeInstanceOf(ApiError);
    await expect(pending).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      status: 400,
      fieldErrors: { page: expect.any(String) },
    });
  });

  it("sanitizes OData errors through the BFF", async () => {
    const { getClient } = mockFlow(
      Response.json(
        { error: { message: "SQL details", innererror: { stack: "private" } } },
        { status: 400 },
      ),
    );
    const response = await bffResponse(getClient);
    expect(await response.json()).toEqual({ status: 400, code: "ODATA_QUERY_INVALID" });
  });

  it("preserves rate-limit status and Retry-After without retrying", async () => {
    const { browserFetch, fetchImpl } = mockFlow(
      new Response(null, { status: 429, headers: { "Retry-After": "15" } }),
    );
    await expect(
      requestPublicApi("products.list", {}, { fetchImpl: browserFetch }),
    ).rejects.toMatchObject({ status: 429, retryAfter: 15, kind: "http" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("maps upstream 500 to safe HTTP 502", async () => {
    const { browserFetch } = mockFlow(
      Response.json({ detail: "database connection password" }, { status: 500 }),
    );
    await expect(
      requestPublicApi("products.list", {}, { fetchImpl: browserFetch }),
    ).rejects.toMatchObject({ status: 502, code: "BACKEND_UNAVAILABLE" });
  });

  it("distinguishes browser network failure from an HTTP error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("private network address");
    });
    await expect(requestPublicApi("products.list", {}, { fetchImpl })).rejects.toMatchObject({
      status: null,
      code: "NETWORK_ERROR",
      kind: "transport",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("normalizes malformed non-JSON HTTP errors", async () => {
    const fetchImpl = vi.fn(async () => new Response("private HTML error", { status: 403 }));
    await expect(requestPublicApi("products.list", {}, { fetchImpl })).rejects.toMatchObject({
      status: 403,
      code: "BACKEND_REQUEST_FAILED",
    });
  });

  it("still rejects protected endpoints before issuing any request", async () => {
    const fetchImpl = vi.fn();
    await expect(requestPublicApi("cart.get", {}, { fetchImpl })).rejects.toThrow("not enabled");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
