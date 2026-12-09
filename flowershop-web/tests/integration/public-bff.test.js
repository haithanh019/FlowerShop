// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createBackendClient } from "@/lib/api/backend-transport";
import { handlePublicBff } from "@/lib/api/public-bff";

const origin = "https://localhost:7221";
const id = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const request = (path = "products.list", init) =>
  new Request(`http://localhost:3000/api/bff/${path}`, init);

function setup(response) {
  const fetchImpl = vi.fn(async () => response);
  const getClient = vi.fn(() => createBackendClient(origin, { fetchImpl }));
  return { fetchImpl, getClient };
}

describe("public BFF", () => {
  it("forwards an allowlisted query and returns JSON without forwarding client credentials", async () => {
    const { fetchImpl, getClient } = setup(Response.json({ value: [] }));
    const result = await handlePublicBff(
      request("products.list?%24top=1", {
        headers: { Authorization: "Bearer untrusted", Cookie: "session=untrusted" },
      }),
      ["products.list"],
      getClient,
    );
    expect(result.status).toBe(200);
    expect(result.headers.get("Cache-Control")).toBe("no-store");
    expect(await result.json()).toEqual({ value: [] });
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url.searchParams.get("$top")).toBe("1");
    expect(options.headers.has("Authorization")).toBe(false);
    expect(options.headers.has("Cookie")).toBe(false);
  });

  it("forwards canonical detail GUIDs", async () => {
    const { fetchImpl, getClient } = setup(Response.json({ Id: id }));
    const result = await handlePublicBff(
      request(`products.detail/${id}`),
      ["products.detail", id],
      getClient,
    );
    expect(result.status).toBe(200);
    expect(fetchImpl.mock.calls[0][0].pathname).toBe(`/odata/v1/Products(${id})`);
  });

  it.each(["auth.login", "auth.register", "cart.get", "adminProducts.list", "https://example.com"])(
    "blocks %s without contacting backend",
    async (key) => {
      const { getClient } = setup(Response.json({}));
      expect((await handlePublicBff(request(), [key], getClient)).status).toBe(404);
      expect(getClient).not.toHaveBeenCalled();
    },
  );

  it("rejects invalid route parameters before fetching", async () => {
    const { getClient } = setup(Response.json({}));
    expect(
      (await handlePublicBff(request(), ["products.detail", "bad-id"], getClient)).status,
    ).toBe(400);
    expect((await handlePublicBff(request(), ["products.list", id], getClient)).status).toBe(400);
    expect(getClient).not.toHaveBeenCalled();
  });

  it("rejects unsupported queries and non-GET requests", async () => {
    const { getClient } = setup(Response.json({}));
    expect(
      (
        await handlePublicBff(
          request("products.list?%24expand=Images"),
          ["products.list"],
          getClient,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handlePublicBff(
          request("products.list", { method: "POST" }),
          ["products.list"],
          getClient,
        )
      ).status,
    ).toBe(405);
    expect(getClient).not.toHaveBeenCalled();
  });

  it("strips backend OData context metadata from successful public responses", async () => {
    const { getClient } = setup(
      Response.json({
        value: [],
        "@odata.context": `${origin}/odata/v1/$metadata#Products`,
        "@odata.count": 0,
      }),
    );
    const result = await handlePublicBff(request(), ["products.list"], getClient);
    expect(await result.json()).toEqual({ value: [], "@odata.count": 0 });
  });

  it("rewrites an allowed OData nextLink to a BFF path", async () => {
    const { getClient } = setup(
      Response.json({ value: [], "@odata.nextLink": `${origin}/odata/v1/Products?$skip=20` }),
    );
    const result = await handlePublicBff(request(), ["products.list"], getClient);
    expect((await result.json())["@odata.nextLink"]).toBe("/api/bff/products.list?%24skip=20");
  });

  it.each([
    "https://example.com/odata/v1/Products?$skip=20",
    `${origin}/odata/v1/AdminProducts?$skip=20`,
    `${origin}/odata/v1/Products?$expand=Images`,
  ])("rejects invalid nextLink %s", async (link) => {
    const { getClient } = setup(Response.json({ value: [], "@odata.nextLink": link }));
    const result = await handlePublicBff(request(), ["products.list"], getClient);
    expect(result.status).toBe(502);
    expect(await result.json()).toEqual({ status: 502, code: "INVALID_NEXT_LINK" });
  });

  it("preserves a 429 status and safe Retry-After but not raw error details", async () => {
    const { getClient } = setup(
      new Response(JSON.stringify({ detail: "internal detail" }), {
        status: 429,
        headers: {
          "Content-Type": "application/problem+json",
          "Retry-After": "15",
          "Set-Cookie": "upstream=secret",
        },
      }),
    );
    const result = await handlePublicBff(request(), ["products.list"], getClient);
    expect(result.status).toBe(429);
    expect(result.headers.get("Retry-After")).toBe("15");
    expect(result.headers.has("Set-Cookie")).toBe(false);
    expect(await result.json()).toEqual({ status: 429, code: "BACKEND_REQUEST_FAILED" });
  });

  it("sanitizes backend server failures", async () => {
    const { getClient } = setup(
      Response.json({ detail: "sensitive internal details" }, { status: 500 }),
    );
    const result = await handlePublicBff(request(), ["products.list"], getClient);
    expect(result.status).toBe(502);
    expect(await result.json()).toEqual({ status: 502, code: "BACKEND_UNAVAILABLE" });
  });

  it("returns a safe configuration failure", async () => {
    const result = await handlePublicBff(request(), ["products.list"], () => {
      throw new Error("private env value");
    });
    expect(result.status).toBe(503);
    expect(await result.json()).toEqual({ status: 503, code: "BFF_UNAVAILABLE" });
  });
});
