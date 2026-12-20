import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test("a customer writes, edits and removes a review of a delivered item", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/reviews");
  const written = page.getByRole("region", { name: "Đánh giá đã viết" });
  await page.getByRole("button", { name: "Viết đánh giá Hoa đã nhận" }).click();
  await page.getByRole("button", { name: "Gửi đánh giá" }).click();
  await expect(page.getByText("Vui lòng chọn số sao.")).toBeVisible();
  await page.getByLabel("4 sao").check();
  await page.getByLabel("Nhận xét").fill("Hoa tươi, giao đúng giờ.");
  await page.getByRole("button", { name: "Gửi đánh giá" }).click();
  await expect(written.getByText("Hoa tươi, giao đúng giờ.")).toBeVisible();
  await expect(page.getByText("Chưa có sản phẩm chờ đánh giá")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await written.getByRole("button", { name: "Sửa" }).click();
  await expect(page.getByLabel("4 sao")).toBeChecked();
  await page.getByLabel("5 sao").check();
  await page.getByRole("button", { name: "Lưu đánh giá" }).click();
  await expect(written.getByText("5/5 sao")).toBeAttached();

  await written.getByRole("button", { name: "Xóa" }).click();
  await page.getByRole("button", { name: "Xóa đánh giá" }).click();
  await expect(written.getByText("Đã xóa", { exact: true })).toBeVisible();
  await expect(written.getByRole("button", { name: "Sửa" })).toHaveCount(0);
});
