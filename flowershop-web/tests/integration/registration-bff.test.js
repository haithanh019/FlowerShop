// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { handleRegistration } from "@/features/auth/register-bff";
import { createAuthService } from "@/features/auth/auth-service-core";
import { createBackendClient } from "@/lib/api/backend-transport";

const origin = "http://127.0.0.1:3100";
const valid = {
  fullName: "  Nguyễn Văn A  ",
  email: " TEST@EXAMPLE.COM ",
  password: " Pass1234 ",
  confirmPassword: " Pass1234 ",
};
const normalized = { ...valid, fullName: "Nguyễn Văn A", email: "test@example.com" };

function request({
  body = JSON.stringify(valid),
  headers = {},
  path = "/api/auth/register",
  method = "POST",
} = {}) {
  const allHeaders = new Headers({
    Origin: origin,
    "Content-Type": "application/json",
    ...headers,
  });
  return new Request(origin + path, {
    method,
    headers: allHeaders,
    ...(method === "POST" ? { body } : {}),
  });
}

function fixture() {
  const register = vi
    .fn()
    .mockResolvedValue({ accessToken: "never-return-this", userId: "private" });
  return { register, getService: vi.fn(() => ({ register })) };
}

async function rejected(options, status, code) {
  const { getService } = fixture();
  const response = await handleRegistration(request(options), getService);
  expect(response.status).toBe(status);
  expect(await response.json()).toMatchObject({ status, code });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(getService).not.toHaveBeenCalled();
}

describe("Registration BFF", () => {
  it("accepts a same-origin request and returns only a success flag", async () => {
    const { register, getService } = fixture();
    const req = request();
    const response = await handleRegistration(req, getService);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ registered: true });
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(register).toHaveBeenCalledExactlyOnceWith(normalized, { signal: req.signal });
  });
  it("rejects a foreign origin", () =>
    rejected({ headers: { Origin: "https://evil.example" } }, 403, "AUTH_ORIGIN_REJECTED"));
  it("rejects a missing or null origin", async () => {
    for (const value of ["", "null"])
      await rejected({ headers: { Origin: value } }, 403, "AUTH_ORIGIN_REJECTED");
  });
  it("rejects cross-site fetch metadata even with a matching origin", () =>
    rejected({ headers: { "Sec-Fetch-Site": "cross-site" } }, 403, "AUTH_ORIGIN_REJECTED"));
  it("rejects a foreign origin despite spoofed forwarded host", () =>
    rejected(
      {
        headers: {
          Origin: "https://evil.example",
          "X-Forwarded-Host": "evil.example",
          "X-Forwarded-Proto": "https",
        },
      },
      403,
      "AUTH_ORIGIN_REJECTED",
    ));
  it("requires explicit HTTPS origin for non-loopback deployment", async () => {
    const { getService } = fixture();
    const make = () =>
      new Request("http://internal.example/api/auth/register", {
        method: "POST",
        headers: { Origin: "https://shop.example", "Content-Type": "application/json" },
        body: JSON.stringify(valid),
      });
    expect((await handleRegistration(make(), getService)).status).toBe(403);
    expect((await handleRegistration(make(), getService, "http://shop.example")).status).toBe(403);
    expect((await handleRegistration(make(), getService, "https://shop.example")).status).toBe(201);
  });
  it("rejects non-POST", () => rejected({ method: "GET" }, 405, "METHOD_NOT_ALLOWED"));
  it("rejects form encoding and query parameters", async () => {
    await rejected(
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
      400,
      "INVALID_API_REQUEST",
    );
    await rejected({ path: "/api/auth/register?role=Admin" }, 400, "INVALID_API_REQUEST");
  });
  it("rejects malformed JSON", () => rejected({ body: "{" }, 400, "INVALID_API_REQUEST"));
  it("rejects actual oversized bodies even without Content-Length", () =>
    rejected({ body: " ".repeat(8193) }, 413, "AUTH_BODY_TOO_LARGE"));
  it("rejects excessive declared body length", () =>
    rejected({ headers: { "Content-Length": "8193" } }, 413, "AUTH_BODY_TOO_LARGE"));
  it("rejects extra fields including roles", () =>
    rejected({ body: JSON.stringify({ ...valid, role: "Admin" }) }, 400, "VALIDATION_FAILED"));
  it("returns safe field names without submitted values", async () => {
    const { getService } = fixture();
    const response = await handleRegistration(
      request({ body: JSON.stringify({ ...valid, confirmPassword: "different" }) }),
      getService,
    );
    expect(await response.json()).toEqual({
      status: 400,
      code: "VALIDATION_FAILED",
      fields: ["confirmPassword"],
    });
    expect(getService).not.toHaveBeenCalled();
  });
  it("maps a real service duplicate-email response without raw details", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ detail: "EMAIL_ALREADY_REGISTERED", private: "secret" }, { status: 409 }),
    );
    const client = createBackendClient("https://localhost:7221", { fetchImpl });
    const response = await handleRegistration(request(), () => createAuthService(client));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ status: 409, code: "EMAIL_ALREADY_REGISTERED" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe("https://localhost:7221/api/auth/register");
    expect(JSON.parse(init.body)).toEqual(normalized);
    expect(init.headers.has("Authorization")).toBe(false);
  });
  it("preserves bounded Retry-After and does not retry", async () => {
    const { register, getService } = fixture();
    register.mockRejectedValue(new ApiError({ status: 429, retryAfter: 20 }));
    const response = await handleRegistration(request(), getService);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("20");
    expect(register).toHaveBeenCalledTimes(1);
  });
  it("maps timeout and unknown failures safely", async () => {
    const { register, getService } = fixture();
    register
      .mockRejectedValueOnce(new ApiError({ code: "REQUEST_TIMEOUT", kind: "transport" }))
      .mockRejectedValueOnce(new Error("secret"));
    const timeout = await handleRegistration(request(), getService);
    expect(timeout.status).toBe(504);
    expect(await timeout.json()).toEqual({ status: 504, code: "REQUEST_TIMEOUT" });
    const unknown = await handleRegistration(request(), getService);
    expect(unknown.status).toBe(503);
    expect(await unknown.json()).toEqual({ status: 503, code: "BFF_UNAVAILABLE" });
  });
});
