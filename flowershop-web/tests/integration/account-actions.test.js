// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { handleAccountAction } from "@/features/auth/account-bff";
import { createAuthService } from "@/features/auth/auth-service-core";
import { resetPasswordSchema } from "@/features/auth/auth.schema";
import { createBackendClient } from "@/lib/api/backend-transport";

const origin = "http://127.0.0.1:3100";
const code = "a".repeat(43);
const valid = { code, password: "Pass1234", confirmPassword: "Pass1234" };

function post(body, headers = {}) {
  return new Request(origin + "/api/auth/reset-password", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function setup(respond = () => new Response(null, { status: 204 })) {
  const fetchImpl = vi.fn(async () => respond());
  const service = createAuthService(createBackendClient("https://localhost:7221", { fetchImpl }));
  return { fetchImpl, service };
}

const reset = (request, service) =>
  handleAccountAction(request, {
    schema: resetPasswordSchema,
    run: (...args) => service.resetPassword(...args),
  });

describe("public account actions", () => {
  it.each([
    ["forgotPassword", "forgot-password", { email: " A@EXAMPLE.COM " }, { email: "a@example.com" }],
    ["resetPassword", "reset-password", valid, valid],
    ["verifyEmail", "verify-email", { code }, { code }],
  ])("%s posts the checked body without a token", async (method, path, input, body) => {
    const { fetchImpl, service } = setup();
    await expect(service[method](input)).resolves.toBe(true);
    const [url, options] = fetchImpl.mock.calls[0];
    expect(url.pathname).toBe("/api/auth/" + path);
    expect(options.headers.has("Authorization")).toBe(false);
    expect(JSON.parse(options.body)).toEqual(body);
  });

  it("returns only a success flag", async () => {
    const { service } = setup();
    const response = await reset(post(valid), service);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ done: true });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.has("set-cookie")).toBe(false);
  });

  it("names only the address added by the server in front of the website", async () => {
    for (const [header, expected] of [
      ["203.0.113.5", "203.0.113.5"],
      ["198.51.100.1, 203.0.113.5", "203.0.113.5"],
      ["198.51.100.1, 2001:db8::1", "2001:db8::1"],
      ["198.51.100.1, unknown", null],
    ]) {
      const { fetchImpl, service } = setup();
      await reset(post(valid, { "X-Forwarded-For": header }), service);
      expect(fetchImpl.mock.calls[0][1].headers.get("x-forwarded-for")).toBe(expected);
    }
  });

  it("stops foreign origins and bad input before the Backend", async () => {
    const { fetchImpl, service } = setup();
    const foreign = await reset(post(valid, { Origin: "https://evil.example" }), service);
    expect(foreign.status).toBe(403);
    const invalid = await reset(post({ ...valid, code: "short", confirmPassword: "x" }), service);
    expect(await invalid.json()).toEqual({
      status: 400,
      code: "VALIDATION_FAILED",
      fields: ["code", "confirmPassword"],
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("passes on a used code and the waiting time, but no other details", async () => {
    const used = setup(() =>
      Response.json({ detail: "ACCOUNT_CODE_INVALID", extra: "private" }, { status: 409 }),
    );
    const refused = await reset(post(valid), used.service);
    expect(await refused.json()).toEqual({ status: 409, code: "ACCOUNT_CODE_INVALID" });
    const limited = setup(
      () => new Response(null, { status: 429, headers: { "Retry-After": "60" } }),
    );
    const response = await reset(post(valid), limited.service);
    expect([response.status, response.headers.get("retry-after")]).toEqual([429, "60"]);
  });
});
