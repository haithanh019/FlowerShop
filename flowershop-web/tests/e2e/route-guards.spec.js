import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

const customerPaths = ["/account", "/cart", "/checkout", "/orders", "/reviews", "/notifications"];
const adminPaths = [
  "/admin",
  "/admin/categories",
  "/admin/products",
  "/admin/orders",
  "/admin/vouchers",
  "/admin/reviews",
];

async function expectLogin(page, path) {
  await expect(page).toHaveURL(
    (url) => url.pathname === "/login" && url.searchParams.get("next") === path,
  );
  await expect(page.getByRole("heading", { level: 1, name: "Đăng nhập" })).toBeVisible();
}

test("guests cannot enter any protected page and retain the safe next path", async ({ page }) => {
  test.setTimeout(60_000);
  for (const path of [...customerPaths, ...adminPaths]) {
    await page.goto(path);
    await expectLogin(page, path);
    await expect(page.getByRole("banner")).toHaveCount(0);
  }
});

test("verified customers can access account, cart and checkout but not admin", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  for (const path of customerPaths) {
    await page.goto(path);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
  }
  await page.goto("/admin/orders");
  await expect(page).toHaveURL("/forbidden");
  await expect(page.getByRole("heading", { name: "Không có quyền truy cập" })).toBeVisible();
});

test("verified administrators cannot access customer-only pages", async ({ page, context }) => {
  await setTestSession(context, "Admin");
  await page.goto("/admin/products");
  await expect(page.getByRole("heading", { name: "Quản lý sản phẩm" })).toBeVisible();
  for (const path of customerPaths) {
    await page.goto(path);
    await expect(page).toHaveURL("/forbidden");
  }
});

test("forged, expired and inactive sessions do not authorize admin pages", async ({
  page,
  context,
}) => {
  for (const options of [{ forged: true }, { expired: true }, { inactive: true }]) {
    await setTestSession(context, "Admin", options);
    await page.goto("/admin");
    await expectLogin(page, "/admin");
  }
});

test("backend verification outage fails closed without calling the user a guest", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Admin", { unavailable: true });
  await page.goto("/admin");
  await expect(page).toHaveURL("/session-unavailable");
  await expect(page.getByRole("heading", { name: "Không thể xác minh phiên" })).toBeVisible();
});

test("client session claims cannot authorize a server page", async ({ page }) => {
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        accountId: "10000000-0000-4000-8000-000000000002",
        role: "Admin",
        expiresAtUtc: new Date(Date.now() + 600_000).toISOString(),
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("banner").locator("summary").click();
  const link = page.getByRole("link", { name: "Quản trị cửa hàng" });
  await expect(link).toBeVisible();
  await link.click();
  await expectLogin(page, "/admin");
});

test("login offers only an allowlisted continuation and the destination rechecks the role", async ({
  page,
  context,
}) => {
  // The real guard still requires the HTTPS fixture to accept the cookie.
  await page.route("**/api/auth/login", async (route) => {
    await setTestSession(context, "Customer");
    await route.fulfill({ json: { authenticated: true } });
  });
  async function login(next) {
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    await page.getByLabel(/^Email\s*\*?$/).fill("test@example.com");
    await page.getByLabel(/^Mật khẩu\s*\*?$/).fill(" Pass1234 ");
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText("Đăng nhập thành công.");
  }
  await login("//evil.example");
  await expect(page.getByRole("link", { name: "Tiếp tục đến trang yêu cầu" })).toHaveCount(0);
  await login("/admin/orders");
  const continuation = page.getByRole("link", { name: "Tiếp tục đến trang yêu cầu" });
  await expect(continuation).toHaveAttribute("href", "/admin/orders");
  await continuation.click();
  await expect(page).toHaveURL("/forbidden");
});
