// @vitest-environment node
import { Buffer } from "node:buffer";
import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { handleSession } from "@/lib/auth/session-bff";
import { verifySession } from "@/lib/auth/session-verifier";
import { createBackendClient } from "@/lib/api/backend-transport";
import { TransportError } from "@/lib/api/fetch-json";

const origin = "http://127.0.0.1:3100";
const id = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const encode = (data) => Buffer.from(JSON.stringify(data)).toString("base64url");
function token(role = "Customer", exp = Math.floor(Date.now() / 1000) + 600) {
  const unsigned = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, role, exp })}`;
  return `${unsigned}.${createHmac("sha256", "fixture-only-not-a-production-key").update(unsigned).digest("base64url")}`;
}
function request(value, { headers = {}, path = "/api/auth/session", method = "GET" } = {}) {
  return new Request(origin + path, {
    method,
    headers: { ...(value ? { Cookie: `flowershop-session-dev=${value}` } : {}), ...headers },
  });
}
function fixture(
  status = 200,
  data = { userId: id, email: "private@example.com", fullName: "Private Name" },
) {
  const upstream = vi.fn(async () => Response.json(data, { status }));
  const getClient = vi.fn(() =>
    createBackendClient("https://localhost:7221", { fetchImpl: upstream }),
  );
  return { upstream, getClient };
}

describe("verified session BFF", () => {
  it("returns guest without backend work when cookie is missing or malformed", async () => {
    const { getClient } = fixture();
    for (const value of [undefined, "header.payload.signature", token("Customer", 1)]) {
      const response = await handleSession(request(value), getClient);
      expect(await response.json()).toEqual({ authenticated: false });
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("vary")).toBe("Cookie");
    }
    expect(getClient).not.toHaveBeenCalled();
  });
  it("validates customer token using the protected profile endpoint and projects only safe session fields", async () => {
    const { upstream, getClient } = fixture();
    const jwt = token();
    const response = await handleSession(request(jwt), getClient);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({
      authenticated: true,
      accountId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      role: "Customer",
      expiresAtUtc: expect.any(String),
    });
    expect(JSON.stringify(body)).not.toContain(jwt);
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(upstream).toHaveBeenCalledTimes(1);
    const [url, init] = upstream.mock.calls[0];
    expect(String(url)).toBe("https://localhost:7221/api/me/profile");
    expect(init.headers.get("authorization")).toBe(`Bearer ${jwt}`);
    expect(init.cache).toBe("no-store");
  });
  it("verifies admin through a bounded role-protected OData read and discards its data", async () => {
    const { upstream, getClient } = fixture(200, { value: [{ Id: "private-product" }] });
    const response = await handleSession(request(token("Admin")), getClient);
    expect(await response.json()).toEqual({
      authenticated: true,
      accountId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      role: "Admin",
      expiresAtUtc: expect.any(String),
    });
    const [url] = upstream.mock.calls[0];
    const target = new URL(url);
    expect(target.pathname).toBe("/odata/v1/AdminProducts");
    expect(target.searchParams.get("$top")).toBe("1");
    expect(target.searchParams.get("$select")).toBe("Id");
  });
  it("never trusts a syntactically valid forged role when backend rejects the token", async () => {
    for (const status of [401, 403]) {
      const { upstream, getClient } = fixture(status, { detail: "private" });
      const response = await handleSession(request(token("Admin")), getClient);
      expect(await response.json()).toEqual({ authenticated: false });
      expect(upstream).toHaveBeenCalledTimes(1);
    }
  });
  it("rejects a successful customer response for a different subject", async () => {
    const { getClient } = fixture(200, { userId: "11111111-1111-1111-1111-111111111111" });
    const response = await handleSession(request(token()), getClient);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ status: 502, code: "INVALID_JSON_RESPONSE" });
  });
  it("distinguishes backend failures from anonymous sessions and suppresses details", async () => {
    const { getClient } = fixture(500, { detail: "private" });
    const response = await handleSession(request(token()), getClient);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ status: 502, code: "BACKEND_UNAVAILABLE" });
    const timeout = await handleSession(request(token()), () => ({
      request: async () => {
        throw new TransportError("REQUEST_TIMEOUT");
      },
    }));
    expect(timeout.status).toBe(504);
    const unavailable = await handleSession(request(token()), () => {
      throw new Error("private");
    });
    expect(await unavailable.json()).toEqual({ status: 503, code: "BFF_UNAVAILABLE" });
  });
  it("rejects duplicate cookies and never accepts the development cookie for HTTPS", async () => {
    const { getClient } = fixture();
    const jwt = token();
    for (const req of [
      request(jwt, {
        headers: { Cookie: `flowershop-session-dev=${jwt}; flowershop-session-dev=${jwt}` },
      }),
      request(jwt),
    ]) {
      const response = await handleSession(
        req,
        getClient,
        req.headers.get("cookie").includes(";") ? undefined : "https://shop.example",
      );
      expect(await response.json()).toEqual({ authenticated: false });
    }
    expect(getClient).not.toHaveBeenCalled();
  });
  it("rejects non-GET, query parameters and cross-site fetch metadata before contacting backend", async () => {
    const { getClient } = fixture();
    for (const [options, status] of [
      [{ method: "POST" }, 405],
      [{ path: "/api/auth/session?role=Admin" }, 400],
      [{ headers: { "Sec-Fetch-Site": "cross-site" } }, 403],
    ]) {
      const response = await handleSession(request(token(), options), getClient);
      expect(response.status).toBe(status);
    }
    expect(getClient).not.toHaveBeenCalled();
  });
  it("rechecks expiration after the backend completes", async () => {
    const now = Date.now();
    const exp = Math.floor(now / 1000) + 1;
    const clock = vi
      .fn()
      .mockReturnValueOnce(now)
      .mockReturnValue(exp * 1000);
    const result = await verifySession(
      token("Customer", exp),
      () => ({ request: async () => ({ status: 200, data: { userId: id } }) }),
      { now: clock },
    );
    expect(result).toBeNull();
  });
});
