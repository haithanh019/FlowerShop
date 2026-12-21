import { expect, test } from "@playwright/test";

test("a reloaded page stays covered until its parts are loaded", async ({ page }) => {
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/api/bff/categories.list**", async (route) => {
    await held;
    await route.continue();
  });
  const cover = page.locator("[data-page-loader]");
  await page.goto("/categories", { waitUntil: "commit" });
  await expect(cover.getByText("Đang tải trang...")).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(cover).toBeVisible();
  release();
  await expect(cover).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
});

test("the cover is not there without scripts", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("[data-page-loader]")).toBeHidden({ timeout: 10_000 });
  await context.close();
});
