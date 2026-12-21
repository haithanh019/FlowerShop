// @vitest-environment node
import { expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { handlePublicBff } from "@/lib/api/public-bff";
import { handleSession } from "@/lib/auth/session-bff";
import { handleLogin } from "@/features/auth/login-bff";
import { handleRegistration } from "@/features/auth/register-bff";
import { handleLogout } from "@/features/auth/logout-bff";
import { fixtureToken } from "../fixtures/auth-fixture.mjs";

const origin = "http://127.0.0.1:3100";
const get = (path, headers = {}) => new Request(origin + path, { headers });
const cookie = (role) => `flowershop-session-dev=${fixtureToken(role)}`;

it("denies every non-public registry action and all auth actions in the public BFF", async () => {
  const getClient = vi.fn();
  const blocked = Object.entries(API_ENDPOINTS).filter(
    ([, endpoint]) => endpoint.role !== "Public",
  );
  expect(blocked).toHaveLength(70);
  for (const key of [
    ...blocked.map(([key]) => key),
    "auth.login",
    "auth.register",
    "auth.forgotPassword",
    "auth.resetPassword",
    "auth.verifyEmail",
    "payments.webhook",
  ]) {
    const req = get(`/api/bff/${key}`, {
      Cookie: cookie("Admin"),
      Authorization: "Bearer ignored",
    });
    const response = await handlePublicBff(req, [key], getClient);
    expect(response.status, key).toBe(404);
    expect(await response.json()).toEqual({ status: 404, code: "ENDPOINT_NOT_AVAILABLE" });
  }
  expect(getClient).not.toHaveBeenCalled();
});

it("rejects explicit foreign and null origins on the read-only session endpoint", async () => {
  const getClient = vi.fn();
  for (const Origin of ["https://evil.example", "null", "https://shop.example.evil.example"]) {
    const response = await handleSession(
      get("/api/auth/session", { Origin, Cookie: cookie("Admin") }),
      getClient,
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ status: 403, code: "AUTH_ORIGIN_REJECTED" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("vary")).toBe("Cookie");
  }
  expect(getClient).not.toHaveBeenCalled();
});

it("allows a same-origin session read with or without an Origin header", async () => {
  const getClient = vi.fn();
  for (const headers of [{}, { Origin: origin, "Sec-Fetch-Site": "same-origin" }]) {
    const response = await handleSession(get("/api/auth/session", headers), getClient);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ authenticated: false });
  }
  expect(getClient).not.toHaveBeenCalled();
});

it("ignores injected authorization and role headers without a session cookie", async () => {
  const getClient = vi.fn();
  const response = await handleSession(
    get("/api/auth/session", {
      Authorization: `Bearer ${fixtureToken("Admin")}`,
      "X-Role": "Admin",
    }),
    getClient,
  );
  expect(await response.json()).toEqual({ authenticated: false });
  expect(getClient).not.toHaveBeenCalled();
});

it("denies cross-site auth writes before any service call or cookie change", async () => {
  const service = vi.fn();
  for (const [path, handler] of [
    ["login", (req) => handleLogin(req, service)],
    ["register", (req) => handleRegistration(req, service)],
    ["logout", (req) => handleLogout(req)],
  ]) {
    for (const headers of [
      { Origin: "https://evil.example" },
      { Origin: origin, "Sec-Fetch-Site": "same-site" },
      { Origin: "null" },
    ]) {
      const req = new Request(`${origin}/api/auth/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie("Admin"), ...headers },
        body: "{}",
      });
      const response = await handler(req);
      expect(response.status, path).toBe(403);
      expect(response.headers.has("set-cookie")).toBe(false);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  }
  expect(service).not.toHaveBeenCalled();
});

it("does not accept a spoofed forwarded origin for session reads", async () => {
  const getClient = vi.fn();
  const response = await handleSession(
    get("/api/auth/session", {
      Origin: "https://evil.example",
      "X-Forwarded-Host": "evil.example",
      "X-Forwarded-Proto": "https",
      Cookie: cookie("Admin"),
    }),
    getClient,
  );
  expect(response.status).toBe(403);
  expect(getClient).not.toHaveBeenCalled();
});
