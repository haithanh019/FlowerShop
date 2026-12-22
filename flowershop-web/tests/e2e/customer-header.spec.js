import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test("storefront header links navigate and show the active page", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await page.goto("/");
  const header = page.getByRole("banner");
  const nav = header.getByRole("navigation", { name: "Điều hướng cửa hàng" });
  await expect(nav.getByRole("link", { name: "Trang chủ" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await nav.getByRole("link", { name: "Danh mục" }).click();
  await expect(page).toHaveURL("/categories");
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Danh mục" })).toHaveAttribute("aria-current", "page");
  await header.getByRole("link", { name: "Giỏ hàng" }).click();
  await expect(page).toHaveURL("/cart");
  await expect(page.getByRole("heading", { level: 1, name: "Giỏ hàng" })).toBeVisible();
  await header.getByRole("link", { name: "Chi Uôn – Trang chủ" }).click();
  await expect(page).toHaveURL("/");
});

test("text typed before the page is interactive stays, and the search page shows it", async ({
  page,
}) => {
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  const box = page.getByRole("banner").getByRole("searchbox");
  await box.fill("hoa lan");
  const interactive = page.waitForResponse("**/api/auth/session");
  release();
  await interactive;
  await expect(box).toHaveValue("hoa lan");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/products\?q=hoa/);
  await expect(box).toHaveValue("hoa lan");
});

test("search submits a safely encoded keyword to the product route", async ({ page }) => {
  const filters = [];
  await page.route("**/api/bff/products.list**", (route) => {
    filters.push(new URL(route.request().url()).searchParams.get("$filter"));
    return route.fulfill({ json: { value: [], "@odata.count": 0 } });
  });
  await page.goto("/");
  const keyword = "Hoa hồng & tulip";
  await page.getByRole("searchbox", { name: "Từ khóa sản phẩm" }).fill(keyword);
  await page.getByRole("button", { name: "Tìm kiếm" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Kết quả tìm kiếm" })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("q")).toBe(keyword);
  await expect(page.getByText(`Từ khóa: ${keyword}`)).toBeVisible();
  await expect(page.getByText("Không tìm thấy sản phẩm phù hợp")).toBeVisible();
  // The homepage and the category chips ask for products too.
  expect(filters).toContain(`contains(Name,'${keyword}')`);
});

test("account disclosure supports keyboard and auth routes use a separate layout", async ({
  page,
}) => {
  await page.goto("/");
  // Before that the menu opens, but the scripts that close it may not run yet.
  await expect(page.locator("[data-page-loader]")).toHaveCount(0);
  const account = page.getByRole("banner").getByLabel("Tài khoản");
  await account.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Đăng nhập" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Đăng nhập" })).not.toBeVisible();
  await expect(account).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Đăng ký" }).click();
  await expect(page).toHaveURL("/register");
  await expect(page.getByRole("heading", { level: 1, name: "Đăng ký" })).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(0);
  await page.getByRole("link", { name: "Về trang chủ" }).click();
  await expect(page).toHaveURL("/");
  await page.getByLabel("Tài khoản").click();
  await page.getByRole("link", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { level: 1, name: "Đăng nhập" })).toBeVisible();
});

test("the account menu closes on a press outside, on Escape and when the focus moves on", async ({
  page,
}) => {
  await page.goto("/");
  const account = page.getByRole("banner").getByLabel("Tài khoản");
  const signIn = page.getByRole("link", { name: "Đăng nhập" });
  await account.click();
  await expect(signIn).toBeVisible();
  await page.mouse.click(5, 500);
  await expect(signIn).toBeHidden();

  await account.click();
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("Escape");
  await expect(signIn).toBeHidden();

  await account.click();
  await expect(signIn).toBeVisible();
  await page.getByRole("banner").getByRole("searchbox").focus();
  await expect(signIn).toBeHidden();
});

for (const width of [320, 1440]) {
  test(`customer header fits ${width}px and supports skip navigation`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const header = page.getByRole("banner");
    await expect(header.getByRole("searchbox")).toBeVisible();
    // On a phone the cart is in the bar at the bottom.
    await expect(header.getByRole("link", { name: "Giỏ hàng" })).toHaveCount(width < 768 ? 0 : 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const skip = header.getByRole("link", { name: "Đến nội dung chính" });
    await skip.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
  });
}
