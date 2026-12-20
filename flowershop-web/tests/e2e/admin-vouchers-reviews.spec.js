import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test.beforeEach(async ({ context, page }) => {
  await setTestSession(context, "Admin");
  await page.setViewportSize({ width: 320, height: 800 });
});
const fits = async (page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

test("an administrator creates, edits and pauses a voucher", async ({ page }) => {
  await page.goto("/admin/vouchers");
  await page.getByRole("link", { name: "Tạo mã giảm giá" }).click();
  await page.getByRole("button", { name: "Lưu mã giảm giá" }).click();
  await expect(page.getByText("Vui lòng chọn thời gian bắt đầu.")).toBeVisible();
  await page.getByLabel("Mã giảm giá").fill("tet2027");
  await page.getByLabel("Mức giảm (%)").fill("10");
  await page.getByLabel("Giảm tối đa (₫)").fill("50000");
  await page.getByLabel("Bắt đầu").fill("2026-12-25T08:00");
  await page.getByLabel("Kết thúc").fill("2027-01-31T23:59");
  await fits(page);
  await page.getByRole("button", { name: "Lưu mã giảm giá" }).click();
  await expect(page).toHaveURL("/admin/vouchers");
  await expect(page.getByText(/08:00 25\/12\/2026 đến 23:59 31\/01\/2027/)).toBeVisible();
  await fits(page);

  await page.getByRole("link", { name: "TET2027" }).click();
  await expect(page.getByLabel("Bắt đầu")).toHaveValue("2026-12-25T08:00");
  await page.getByLabel("Mức giảm (%)").fill("15");
  await page.getByRole("button", { name: "Lưu mã giảm giá" }).click();
  await expect(page.getByText(/Giảm 15%/)).toBeVisible();
  // The mouse rests on the notifications, which keeps them open over the button on a small screen.
  await page.reload();
  await page.getByRole("button", { name: "Tạm ngừng mã TET2027" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xác nhận" }).click();
  await expect(page.getByRole("button", { name: "Bật lại mã TET2027" })).toBeVisible();
});

test("an administrator hides a review with a reason and shows it again", async ({ page }) => {
  await page.goto("/admin/reviews");
  await page.getByRole("button", { name: "Ẩn đánh giá Hoa quản trị" }).click();
  await page.getByRole("button", { name: "Ẩn đánh giá", exact: true }).click();
  await expect(page.getByText("Vui lòng nhập lý do ẩn.")).toBeVisible();
  await page.getByLabel("Lý do ẩn").fill("Quảng cáo");
  await page.getByRole("button", { name: "Ẩn đánh giá", exact: true }).click();
  await expect(page.getByText("Lý do ẩn: Quảng cáo")).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Hiển thị lại đánh giá Hoa quản trị" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xác nhận" }).click();
  await expect(page.getByRole("button", { name: "Ẩn đánh giá Hoa quản trị" })).toBeVisible();
  await expect(page.getByText("Lý do ẩn: Quảng cáo")).toHaveCount(0);
});
