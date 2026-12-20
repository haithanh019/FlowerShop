import { expect, test } from "@playwright/test";
import { fixtureToken, setTestSession } from "../fixtures/auth-fixture.mjs";

function expectSecurityHeaders(response) {
  const headers = response.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  const policy = headers["content-security-policy"];
  for (const rule of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'"]) {
    expect(policy).toContain(rule);
  }
  expect(policy).not.toContain("unsafe-eval");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["x-powered-by"]).toBeUndefined();
}

test("security response headers cover public, authentication and protected pages", async ({
  context,
}) => {
  for (const path of ["/", "/login", "/register", "/api/auth/session"]) {
    const response = await context.request.get(path);
    expect(response.status()).toBe(200);
    expectSecurityHeaders(response);
  }
  await setTestSession(context, "Admin");
  const response = await context.request.get("/admin/orders");
  expect(response.status()).toBe(200);
  expectSecurityHeaders(response);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("real session endpoint ignores injected bearer and role headers", async ({ request }) => {
  const response = await request.get("/api/auth/session", {
    headers: { Authorization: `Bearer ${fixtureToken("Admin")}`, "X-Role": "Admin" },
  });
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ authenticated: false });
  expect(response.headers()["cache-control"]).toBe("no-store");
});

test("session reads do not leak identity across isolated browser contexts", async ({
  browser,
  baseURL,
}) => {
  const customer = await browser.newContext({ baseURL });
  const admin = await browser.newContext({ baseURL });
  const guest = await browser.newContext({ baseURL });
  try {
    await setTestSession(customer, "Customer");
    await setTestSession(admin, "Admin");
    for (const [context, role] of [
      [customer, "Customer"],
      [admin, "Admin"],
      [guest, null],
      [customer, "Customer"],
    ]) {
      const response = await context.request.get("/api/auth/session");
      expect(response.status()).toBe(200);
      expect(await response.json()).toEqual(
        role
          ? {
              authenticated: true,
              accountId: expect.stringMatching(/^[0-9a-f-]{36}$/),
              role,
              expiresAtUtc: expect.any(String),
            }
          : { authenticated: false },
      );
      expect(response.headers()["cache-control"]).toBe("no-store");
      expect(response.headers().vary).toContain("Cookie");
      expect(response.headers()["set-cookie"]).toBeUndefined();
    }
  } finally {
    await Promise.all([customer.close(), admin.close(), guest.close()]);
  }
});

test("a foreign-origin session read cannot use an existing valid cookie", async ({ context }) => {
  await setTestSession(context, "Admin");
  const response = await context.request.get("/api/auth/session", {
    headers: { Origin: "https://evil.example" },
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({ status: 403, code: "AUTH_ORIGIN_REJECTED" });
  expect(response.headers()["access-control-allow-origin"]).toBeUndefined();
  const valid = await context.request.get("/api/auth/session");
  expect(await valid.json()).toMatchObject({ authenticated: true, role: "Admin" });
});

test("logout is available during backend session verification failure and clears the cookie", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Admin", { unavailable: true });
  await page.goto("/admin/orders");
  await expect(page).toHaveURL("/session-unavailable");
  await expect(page.getByRole("heading", { name: "Không thể xác minh phiên" })).toBeVisible();
  const logout = page.getByRole("button", { name: "Đăng xuất", exact: true });
  await expect(logout).toBeVisible();
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/auth/logout") && r.request().method() === "POST",
  );
  await logout.click();
  expect((await response).status()).toBe(204);
  await expect(page).toHaveURL("/");
  expect((await context.cookies()).some((cookie) => cookie.name === "flowershop-session-dev")).toBe(
    false,
  );
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(
    (url) => url.pathname === "/login" && url.searchParams.get("next") === "/admin/orders",
  );
});
