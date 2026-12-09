// @vitest-environment node
import { expect, it } from "vitest";
import { handleLogout } from "@/features/auth/logout-bff";

const origin = "http://127.0.0.1:3100";
function request({ body = "{}", headers = {}, path = "/api/auth/logout", method = "POST" } = {}) {
  return new Request(origin + path, {
    method,
    headers: { Origin: origin, "Content-Type": "application/json", ...headers },
    ...(method === "POST" ? { body } : {}),
  });
}
async function reject(options, status, code, configuredOrigin) {
  const response = await handleLogout(request(options), configuredOrigin);
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ status, code });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.has("set-cookie")).toBe(false);
}

it("clears cookies idempotently without consulting the backend or returning token data", async () => {
  for (const cookie of [
    "",
    "flowershop-session-dev=header.payload.signature",
    "flowershop-session-dev=invalid",
  ]) {
    const response = await handleLogout(request({ headers: { Cookie: cookie } }));
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(response.headers.get("set-cookie")).toMatch(
      /^flowershop-session-dev=; Path=\/; HttpOnly; SameSite=Lax; Max-Age=0;/,
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
});
it("clears the secure cookie using the configured HTTPS origin", async () => {
  const response = await handleLogout(
    request({ headers: { Origin: "https://shop.example" } }),
    "https://shop.example",
  );
  expect(response.status).toBe(204);
  expect(response.headers.get("set-cookie")).toMatch(/^__Host-flowershop-session=;.*; Secure$/);
});
it("rejects cross-origin, missing and cross-site requests without changing cookies", async () => {
  for (const headers of [
    { Origin: "https://evil.example" },
    { Origin: "" },
    { "Sec-Fetch-Site": "cross-site" },
  ]) {
    await reject({ headers }, 403, "AUTH_ORIGIN_REJECTED");
  }
});
it("rejects insecure configured origins and forwarded-host spoofing", async () => {
  await reject(
    { headers: { Origin: "http://shop.example" } },
    403,
    "AUTH_ORIGIN_REJECTED",
    "http://shop.example",
  );
  await reject(
    { headers: { Origin: "https://evil.example", "X-Forwarded-Host": "evil.example" } },
    403,
    "AUTH_ORIGIN_REJECTED",
  );
});
it("rejects GET, query parameters and non-JSON bodies", async () => {
  await reject({ method: "GET" }, 405, "METHOD_NOT_ALLOWED");
  await reject({ path: "/api/auth/logout?next=/admin" }, 400, "INVALID_API_REQUEST");
  await reject({ headers: { "Content-Type": "text/plain" } }, 400, "INVALID_API_REQUEST");
});
it("rejects malformed JSON, extra fields and oversized requests", async () => {
  for (const body of ["{", "null", "[]", '{"role":"Admin"}']) {
    await reject({ body }, 400, "INVALID_API_REQUEST");
  }
  await reject({ body: " ".repeat(8193) }, 413, "AUTH_BODY_TOO_LARGE");
});
