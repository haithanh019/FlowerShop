import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test("the bell shows the newest notifications without leaving the page", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  await page.goto("/categories");
  const bell = page.getByRole("banner").locator("summary", { hasText: "Thông báo" });
  const panel = page.getByRole("region", { name: "Thông báo mới nhất" });
  await bell.click();
  await expect(panel.getByRole("listitem").first()).toBeVisible();
  await expect(page).toHaveURL("/categories");
  await page.mouse.click(5, 600);
  await expect(panel).toBeHidden();

  await page.setViewportSize({ width: 390, height: 800 });
  await bell.click();
  await expect(panel).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  await bell.click();
  await panel.getByRole("link", { name: "Xem tất cả thông báo" }).click();
  await expect(page).toHaveURL("/notifications");
  await expect(panel).toBeHidden();
});

test("a customer reads notifications one by one and all together", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await page.goto("/notifications");
  const bell = page.getByRole("banner").locator("summary", { hasText: "Thông báo" });
  await expect(bell).toContainText(/3 chưa đọc/);
  await page.getByRole("button", { name: "Đánh dấu đã đọc: Thông báo số 1" }).click();
  await expect(bell).toContainText(/2 chưa đọc/);

  await page.getByRole("link", { name: "Chưa đọc", exact: true }).click();
  await expect(page).toHaveURL("/notifications?unread=1");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(2);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Đánh dấu tất cả đã đọc" }).click();
  await expect(page.getByText("Không có thông báo chưa đọc")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(bell).not.toContainText(/chưa đọc/);
});
