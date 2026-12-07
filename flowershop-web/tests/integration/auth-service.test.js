// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createBackendClient } from "@/lib/api/backend-transport";
import { createAuthService } from "@/features/auth/auth-service-core";
import { ApiError } from "@/lib/api/api-error";

const origin = "https://localhost:7221";
const login = { email: " CUSTOMER@EXAMPLE.COM ", password: " x " };
const registration = {
  fullName: " Nguyễn Văn A ",
  email: login.email,
  password: " FlowerShop#2026 ",
  confirmPassword: " FlowerShop#2026 ",
};
const account = {
  userId: "8a4aa123-9912-4393-b07c-5fd7de454baa",
  fullName: "Nguyễn Văn A",
  email: "customer@example.com",
  createdAtUtc: "2026-12-07T00:00:00.1234567Z",
};
// Synthetic compact token: no actual credentials, signature or account claims.
const session = {
  accessToken: "test.header.signature",
  expiresAtUtc: "2026-12-07T00:15:00Z",
  tokenType: "Bearer",
};

function setup(data, status = 200, headers) {
  const fetchImpl = vi.fn(async () => Response.json(data, { status, headers }));
  return { fetchImpl, service: createAuthService(createBackendClient(origin, { fetchImpl })) };
}

describe("auth service over existing backend transport", () => {
  it("posts a normalized login DTO without Authorization and returns only the server session contract", async () => {
    const { service, fetchImpl } = setup({ ...session, password: "private", role: "Admin" });
    expect(await service.login(login)).toEqual(session);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url.href).toBe(`${origin}/api/auth/login`);
    expect(options.method).toBe("POST");
    expect(options.headers.has("Authorization")).toBe(false);
    expect(options.headers.get("Content-Type")).toBe("application/json");
    expect(options.cache).toBe("no-store");
    expect(options.redirect).toBe("error");
    expect(JSON.parse(options.body)).toEqual({ email: account.email, password: login.password });
  });
  it("posts registration with all four DTO fields and excludes unexpected response properties", async () => {
    const { service, fetchImpl } = setup(
      { ...account, accessToken: "private", passwordHash: "private" },
      201,
    );
    expect(await service.register(registration)).toEqual(account);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url.href).toBe(`${origin}/api/auth/register`);
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      ...registration,
      fullName: account.fullName,
      email: account.email,
    });
  });
  it("rejects invalid requests before touching the transport", async () => {
    const { service, fetchImpl } = setup(session);
    await expect(service.login({ ...login, password: " " })).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_FAILED",
      fieldErrors: { password: expect.any(String) },
    });
    await expect(service.register({ ...registration, role: 1 })).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_FAILED",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("maps login 401 to safe invalid credentials without retry", async () => {
    const { service, fetchImpl } = setup({ detail: "private" }, 401);
    await expect(service.login(login)).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it("maps the verified duplicate-email conflict", async () => {
    const { service } = setup({ detail: "EMAIL_ALREADY_REGISTERED" }, 409);
    await expect(service.register(registration)).rejects.toMatchObject({
      status: 409,
      code: "EMAIL_ALREADY_REGISTERED",
    });
  });
  it("does not trust a duplicate-email code with the wrong HTTP status", async () => {
    const { service } = setup({ detail: "EMAIL_ALREADY_REGISTERED" }, 400);
    await expect(service.register(registration)).rejects.toMatchObject({
      status: 400,
      code: "BACKEND_REQUEST_FAILED",
    });
  });
  it("normalizes backend validation and hides raw error content", async () => {
    const { service } = setup({ errors: { Email: ["SECRET"], unknown: ["SECRET"] } }, 400);
    const error = await service.register(registration).catch((reason) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(Object.keys(error.fieldErrors)).toEqual(["email"]);
    expect(JSON.stringify(error)).not.toContain("SECRET");
  });
  it("preserves Retry-After and never retries registration", async () => {
    const { service, fetchImpl } = setup({}, 429, { "Retry-After": "15" });
    await expect(service.register(registration)).rejects.toMatchObject({
      status: 429,
      retryAfter: 15,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it("normalizes a network failure", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("PRIVATE");
    });
    const service = createAuthService(createBackendClient(origin, { fetchImpl }));
    await expect(service.login(login)).rejects.toMatchObject({
      kind: "transport",
      code: "NETWORK_ERROR",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it("forwards cancellation without retry", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl = vi.fn(async (_, options) => {
      options.signal.throwIfAborted();
    });
    const service = createAuthService(createBackendClient(origin, { fetchImpl }));
    await expect(service.login(login, { signal: controller.signal })).rejects.toMatchObject({
      code: "REQUEST_ABORTED",
    });
  });
  it.each([
    null,
    { ...session, accessToken: "not-a-jwt" },
    { ...session, tokenType: "Other" },
    { ...session, expiresAtUtc: "2026-12-07T00:15:00" },
  ])("rejects malformed login responses", async (data) => {
    await expect(setup(data).service.login(login)).rejects.toMatchObject({
      code: "INVALID_JSON_RESPONSE",
    });
  });
  it("rejects malformed registration response", async () => {
    await expect(
      setup({ ...account, userId: "invalid" }, 201).service.register(registration),
    ).rejects.toMatchObject({ code: "INVALID_JSON_RESPONSE" });
  });
  it("rejects unexpected success statuses", async () => {
    await expect(setup(account, 200).service.register(registration)).rejects.toMatchObject({
      code: "UNEXPECTED_SUCCESS_STATUS",
    });
  });
});
