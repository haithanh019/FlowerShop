import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test("a customer reads notifications one by one and all together", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await page.goto("/notifications");
  const bell = page.getByRole("banner").getByRole("link", { name: /^Thông báo/ });
  await expect(bell).toHaveAccessibleName(/3 chưa đọc/);
  await page.getByRole("button", { name: "Đánh dấu đã đọc: Thông báo số 1" }).click();
  await expect(bell).toHaveAccessibleName(/2 chưa đọc/);

  await page.getByRole("link", { name: "Chưa đọc", exact: true }).click();
  await expect(page).toHaveURL("/notifications?unread=1");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(2);
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Đánh dấu tất cả đã đọc" }).click();
  await expect(page.getByText("Không có thông báo chưa đọc")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(bell).toHaveAccessibleName("Thông báo");
});
