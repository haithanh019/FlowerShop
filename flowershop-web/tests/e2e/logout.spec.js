import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

async function expectLogin(page, next) {
  await expect(page).toHaveURL(
    (url) => url.pathname === "/login" && url.searchParams.get("next") === next,
  );
  await expect(page.getByRole("heading", { level: 1, name: "Đăng nhập" })).toBeVisible();
}
async function expectCookieRemoved(context) {
  expect((await context.cookies()).some((cookie) => cookie.name === "flowershop-session-dev")).toBe(
    false,
  );
}

test("customer logout clears the actual HttpOnly cookie and protected routes reject the next request", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  await page.goto("/account");
  await expect(page.getByRole("heading", { level: 1, name: "Tài khoản" })).toBeVisible();
  await page.getByRole("banner").getByLabel("Tài khoản").click();
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/auth/logout") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  expect((await response).status()).toBe(204);
  await expect(page).toHaveURL("/");
  await expectCookieRemoved(context);
  await page.goto("/account");
  await expectLogin(page, "/account");
});
test("administrator can log out without a backend mutation", async ({ page, context }) => {
  await setTestSession(context, "Admin");
  await page.goto("/admin/orders");
  await expect(page.getByRole("heading", { level: 1, name: "Quản lý đơn hàng" })).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL("/");
  await expectCookieRemoved(context);
  await page.goto("/admin/orders");
  await expectLogin(page, "/admin/orders");
});
test("logout in one tab invalidates an open protected page in another tab", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Admin");
  const other = await context.newPage();
  await other.goto("/admin/products");
  await expect(other.getByRole("heading", { name: "Quản lý sản phẩm", level: 1 })).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Tổng quan quản trị", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL("/");
  await expectLogin(other, "/admin/products");
  await expectCookieRemoved(context);
});
test("an expired client session leaves the open admin page without renewing the JWT", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Admin");
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        accountId: "10000000-0000-4000-8000-000000000002",
        role: "Admin",
        expiresAtUtc: new Date(now + 60_000).toISOString(),
      },
    }),
  );
  await page.goto("/admin/orders");
  await expect(page.getByRole("heading", { name: "Quản lý đơn hàng", level: 1 })).toBeVisible();
  await page.clock.fastForward(60_001);
  await expectLogin(page, "/admin/orders");
  await expect(page.getByRole("heading", { name: "Quản lý đơn hàng" })).toHaveCount(0);
});
test("real logout BFF denies CSRF and keeps the existing cookie on rejection", async ({
  page,
  context,
  baseURL,
}) => {
  await setTestSession(context, "Customer");
  const denied = await context.request.post("/api/auth/logout", {
    headers: { Origin: "https://evil.example" },
    data: {},
  });
  expect(denied.status()).toBe(403);
  expect(denied.headers()["set-cookie"]).toBeUndefined();
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Tài khoản", level: 1 })).toBeVisible();
  const success = await context.request.post("/api/auth/logout", {
    headers: { Origin: new URL(baseURL).origin },
    data: {},
  });
  expect(success.status()).toBe(204);
  expect(success.headers()["cache-control"]).toBe("no-store");
  await expectCookieRemoved(context);
  const repeated = await context.request.post("/api/auth/logout", {
    headers: { Origin: new URL(baseURL).origin },
    data: {},
  });
  expect(repeated.status()).toBe(204);
});
