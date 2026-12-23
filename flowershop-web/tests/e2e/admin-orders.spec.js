import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test("an administrator moves an order from new to delivered", async ({ page, context }) => {
  await setTestSession(context, "Admin");
  await page.setViewportSize({ width: 320, height: 700 });
  const dialog = page.getByRole("alertdialog");
  // The new order waits on the first page and is confirmed there.
  await page.goto("/admin");
  await expect(page.getByRole("list", { name: "Chờ xác nhận" })).toContainText("Hoa quản trị × 1");
  await expect(page.getByRole("list", { name: "Chờ xác nhận" })).toContainText("Quận 1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Xác nhận đơn FS-ADMIN" }).click();
  await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(page.getByText("Không còn đơn nào ở bước này")).toBeVisible();
  await page.getByRole("link", { name: /^Chờ chuẩn bị/ }).click();
  await expect(page).toHaveURL("/admin?status=1");
  await expect(page.getByRole("link", { name: "Xem đơn FS-ADMIN" })).toBeVisible();

  await page.goto("/admin/orders");
  // On a phone the filters are folded away and close again after filtering.
  const filters = page.getByRole("button", { name: /^Bộ lọc/ });
  await filters.click();
  await page.getByLabel("Trạng thái").selectOption({ label: "Đã hủy" });
  await page.getByRole("button", { name: "Lọc", exact: true }).click();
  await expect(page).toHaveURL("/admin/orders?status=5");
  await expect(page.getByText("Không có đơn hàng phù hợp")).toBeVisible();
  await expect(page.getByLabel("Trạng thái")).toBeHidden();
  await expect(filters).toHaveText(/Đang lọc/);
  await filters.click();
  await page.getByRole("link", { name: "Xóa bộ lọc" }).click();
  await page.getByRole("link", { name: "FS-ADMIN" }).click();
  await expect(page.getByText("customer@example.test")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  for (const [action, confirm, result] of [
    ["Bắt đầu chuẩn bị", "Xác nhận", "Đang chuẩn bị"],
    ["Bắt đầu giao hàng", "Xác nhận", "Đang giao"],
    ["Đã thu tiền COD", "Đã thu đủ tiền", /Đã thanh toán/],
    ["Xác nhận đã giao", "Xác nhận", "Đã giao"],
  ]) {
    await page.getByRole("main").getByRole("button", { name: action, exact: true }).click();
    await dialog.getByRole("button", { name: confirm, exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole("main").getByText(result, { exact: typeof result === "string" }),
    ).toBeVisible();
  }
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
});
