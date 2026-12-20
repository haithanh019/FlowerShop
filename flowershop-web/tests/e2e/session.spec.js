import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

const endpoint = "**/api/auth/session";
const header = (page) => page.getByRole("banner");
const active = (role) => ({
  authenticated: true,
  accountId: "10000000-0000-4000-8000-000000000001",
  role,
  expiresAtUtc: new Date(Date.now() + 600_000).toISOString(),
});

test("real session route returns guest with no-store and rejects malformed cookies without backend", async ({
  request,
}) => {
  for (const headers of [{}, { Cookie: "flowershop-session-dev=header.payload.signature" }]) {
    const response = await request.get("/api/auth/session", { headers });
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ authenticated: false });
    expect(response.headers()["cache-control"]).toBe("no-store");
  }
  expect((await request.get("/api/auth/session?role=Admin")).status()).toBe(400);
});
test("verified customer and admin navigation uses the public session projection", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  await page.goto("/");
  await header(page).locator("summary").click();
  await expect(header(page).getByRole("link", { name: "Tài khoản khách hàng" })).toBeVisible();
  await header(page).getByRole("link", { name: "Tài khoản khách hàng" }).click();
  await expect(page).toHaveURL("/account");
  await expect(page.getByRole("heading", { level: 1, name: "Tài khoản" })).toBeVisible();
  await setTestSession(context, "Admin");
  await page.goto("/");
  await header(page).locator("summary").click();
  await expect(header(page).getByRole("link", { name: "Quản trị cửa hàng" })).toBeVisible();
  await expect(header(page).getByRole("link", { name: "Tài khoản khách hàng" })).toHaveCount(0);
});
test("login success refreshes the public session before storefront navigation", async ({
  page,
}) => {
  let loggedIn = false;
  await page.route(endpoint, (route) =>
    route.fulfill({ status: 200, json: loggedIn ? active("Customer") : { authenticated: false } }),
  );
  await page.route("**/api/auth/login", (route) => {
    loggedIn = true;
    return route.fulfill({ status: 200, json: { authenticated: true } });
  });
  await page.goto("/login");
  await page.getByLabel(/^Email\s*\*?$/).fill("TEST@EXAMPLE.COM");
  await page.getByLabel(/^Mật khẩu\s*\*?$/).fill(" Pass1234 ");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Đăng nhập thành công.");
  await page.getByRole("link", { name: "Về trang chủ" }).click();
  await header(page).locator("summary").click();
  await expect(header(page).getByRole("link", { name: "Tài khoản khách hàng" })).toBeVisible();
});
test("session outage is not treated as verified identity and permits explicit refresh", async ({
  page,
}) => {
  let unavailable = true;
  await page.route(endpoint, (route) =>
    route.fulfill({
      status: unavailable ? 503 : 200,
      json: unavailable ? { status: 503, code: "BFF_UNAVAILABLE" } : active("Admin"),
    }),
  );
  await page.goto("/");
  await header(page).locator("summary").click();
  await expect(header(page).getByText("Không thể kiểm tra phiên.")).toBeVisible();
  await expect(header(page).getByRole("link", { name: "Quản trị cửa hàng" })).toHaveCount(0);
  unavailable = false;
  await header(page).getByRole("button", { name: "Thử lại" }).click();
  await expect(header(page).getByRole("link", { name: "Quản trị cửa hàng" })).toBeVisible();
});

test("the UI drops an expired session without renewing its token", async ({ page }) => {
  const now = new Date("2026-12-07T00:00:00Z");
  await page.clock.install({ time: now });
  await page.route(endpoint, (route) =>
    route.fulfill({
      status: 200,
      json: {
        authenticated: true,
        accountId: "10000000-0000-4000-8000-000000000002",
        role: "Admin",
        expiresAtUtc: new Date(now.getTime() + 600_000).toISOString(),
      },
    }),
  );
  await page.goto("/");
  await header(page).locator("summary").click();
  await expect(header(page).getByRole("link", { name: "Quản trị cửa hàng" })).toBeVisible();
  await page.clock.fastForward(600_001);
  await expect(header(page).getByRole("link", { name: "Quản trị cửa hàng" })).toHaveCount(0);
  await expect(header(page).getByRole("link", { name: "Đăng nhập" })).toBeVisible();
});
