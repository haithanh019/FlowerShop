// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { handleLogin } from "@/features/auth/login-bff";
import { createAuthService } from "@/features/auth/auth-service-core";
import { createBackendClient } from "@/lib/api/backend-transport";

const origin = "http://127.0.0.1:3100";
const input = { email: " TEST@EXAMPLE.COM ", password: " Pass1234 " };
const normalized = { email: "test@example.com", password: input.password };
const token = "header.payload.signature";
const session = () => ({
  accessToken: token,
  tokenType: "Bearer",
  expiresAtUtc: new Date(Date.now() + 900000).toISOString(),
});
function request({
  body = JSON.stringify(input),
  headers = {},
  path = "/api/auth/login",
  method = "POST",
} = {}) {
  return new Request(origin + path, {
    method,
    headers: { Origin: origin, "Content-Type": "application/json", ...headers },
    ...(method === "POST" ? { body } : {}),
  });
}
function fixture() {
  const login = vi.fn(async () => session());
  return { login, getService: vi.fn(() => ({ login })) };
}
async function rejected(options, status, code) {
  const { getService } = fixture();
  const response = await handleLogin(request(options), getService);
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ status, code });
  expect(response.headers.has("set-cookie")).toBe(false);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(getService).not.toHaveBeenCalled();
}

describe("Login BFF", () => {
  it("calls the actual service once and exposes only a success flag and HttpOnly cookie", async () => {
    const fetchImpl = vi.fn(async () => Response.json(session()));
    const client = createBackendClient("https://localhost:7221", { fetchImpl });
    const response = await handleLogin(request(), () => createAuthService(client));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ authenticated: true });
    expect(response.headers.get("set-cookie")).toMatch(
      /^flowershop-session-dev=header\.payload\.signature; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+$/,
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe("https://localhost:7221/api/auth/login");
    expect(JSON.parse(init.body)).toEqual(normalized);
  });
  it("uses Secure and __Host- with configured HTTPS origin", async () => {
    const { getService } = fixture();
    const response = await handleLogin(
      request({ headers: { Origin: "https://shop.example" } }),
      getService,
      "https://shop.example",
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/^__Host-flowershop-session=.*; Secure$/);
  });
  it("rejects foreign, missing and cross-site origins", async () => {
    for (const headers of [
      { Origin: "https://evil.example" },
      { Origin: "" },
      { "Sec-Fetch-Site": "cross-site" },
    ])
      await rejected({ headers }, 403, "AUTH_ORIGIN_REJECTED");
  });
  it("rejects non-POST methods", () => rejected({ method: "GET" }, 405, "METHOD_NOT_ALLOWED"));
  it("rejects form-encoded requests and query parameters", async () => {
    await rejected(
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
      400,
      "INVALID_API_REQUEST",
    );
    await rejected({ path: "/api/auth/login?role=Admin" }, 400, "INVALID_API_REQUEST");
  });
  it("rejects malformed and oversized JSON", async () => {
    await rejected({ body: "{" }, 400, "INVALID_API_REQUEST");
    await rejected({ body: " ".repeat(8193) }, 413, "AUTH_BODY_TOO_LARGE");
  });
  it("rejects extra fields and invalid credentials shape before calling backend", async () => {
    await rejected({ body: JSON.stringify({ ...input, role: "Admin" }) }, 400, "VALIDATION_FAILED");
    await rejected({ body: "{}" }, 400, "VALIDATION_FAILED");
  });
  it("maps 401 to generic invalid credentials without issuing cookies", async () => {
    const { login, getService } = fixture();
    login.mockRejectedValue(new ApiError({ status: 401 }));
    const response = await handleLogin(request(), getService);
    expect(await response.json()).toEqual({ status: 401, code: "INVALID_CREDENTIALS" });
    expect(response.status).toBe(401);
    expect(response.headers.has("set-cookie")).toBe(false);
  });
  it("preserves bounded rate limit metadata and never retries", async () => {
    const { login, getService } = fixture();
    login.mockRejectedValue(new ApiError({ status: 429, retryAfter: 30 }));
    const response = await handleLogin(request(), getService);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("30");
    expect(login).toHaveBeenCalledTimes(1);
    expect(response.headers.has("set-cookie")).toBe(false);
  });
  it("rejects invalid or expired upstream sessions without leaking the token", async () => {
    const { login, getService } = fixture();
    login.mockResolvedValue({ ...session(), expiresAtUtc: "2020-01-01T00:00:00Z" });
    const response = await handleLogin(request(), getService);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ status: 502, code: "INVALID_JSON_RESPONSE" });
    expect(response.headers.has("set-cookie")).toBe(false);
  });
  it("maps timeout and unexpected errors without exposing exception details", async () => {
    const { login, getService } = fixture();
    login
      .mockRejectedValueOnce(new ApiError({ code: "REQUEST_TIMEOUT", kind: "transport" }))
      .mockRejectedValueOnce(new Error("private"));
    const timeout = await handleLogin(request(), getService);
    expect(timeout.status).toBe(504);
    expect(await timeout.json()).toEqual({ status: 504, code: "REQUEST_TIMEOUT" });
    const unexpected = await handleLogin(request(), getService);
    expect(unexpected.status).toBe(503);
    expect(await unexpected.json()).toEqual({ status: 503, code: "BFF_UNAVAILABLE" });
  });
});
