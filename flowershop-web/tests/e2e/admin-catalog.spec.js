import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test.beforeEach(async ({ context, page }) => {
  await setTestSession(context, "Admin");
  await page.setViewportSize({ width: 320, height: 800 });
});
const fits = async (page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

test("an administrator creates a product, changes stock and manages images", async ({ page }) => {
  await page.goto("/admin/products");
  await page.getByRole("link", { name: "Thêm sản phẩm" }).click();
  await page.getByRole("button", { name: "Lưu sản phẩm" }).click();
  await expect(page.getByText("Vui lòng chọn danh mục.")).toBeVisible();
  await page.getByLabel("Tên sản phẩm").fill("Bó hồng đỏ");
  await page.getByLabel("Giá bán (₫)").fill("350000");
  await expect(page.getByLabel("Đường dẫn")).toHaveValue("bo-hong-do");
  await page.getByLabel("Danh mục").selectOption({ label: "Hoa hồng SEO" });
  await page.getByLabel("Tồn kho ban đầu").fill("10");
  await page.getByLabel(/^Đang bán/).check();
  // Longer than the limit of the sign-in requests.
  await page.getByLabel("Mô tả").fill("Hoa tươi đẹp ".repeat(300).trim());
  await fits(page);
  await page.getByRole("button", { name: "Lưu sản phẩm" }).click();
  await expect(page).toHaveURL(/\/admin\/products\/64000000/);
  await expect(page.getByLabel("Danh mục")).toHaveValue(/^20000000/);

  await page.getByLabel("Số lượng thay đổi").fill("3");
  await page.getByRole("button", { name: "Giảm bớt" }).click();
  await expect(page.getByText("Hiện có: 7")).toBeVisible();
  await page.getByLabel("Số lượng thay đổi").fill("2");
  await page.getByRole("button", { name: "Nhập thêm" }).click();
  await expect(page.getByText("Hiện có: 9")).toBeVisible();

  for (const number of [1, 2]) {
    await page.getByLabel("Thêm hình ảnh").setInputFiles({
      name: "hoa.png",
      mimeType: "image/png",
      buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    });
    await expect(page.getByRole("listitem", { name: `Ảnh ${number}` })).toBeVisible();
  }
  await fits(page);
  // The notifications would cover the buttons on a small screen.
  await page.reload();
  const second = page.getByRole("listitem", { name: "Ảnh 2" });
  await second.getByRole("button", { name: "Đặt làm ảnh chính" }).click();
  await expect(second.getByText("Ảnh chính", { exact: true })).toBeVisible();
  await page.reload();
  await second.getByRole("button", { name: "Lên trước" }).click();
  await expect(
    page.getByRole("listitem", { name: "Ảnh 1" }).getByText("Ảnh chính", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Xóa ảnh 2" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xóa hình ảnh" }).click();
  await expect(second).toHaveCount(0);

  await page.goto("/admin/products");
  await expect(page.getByRole("link", { name: "Bó hồng đỏ" })).toBeVisible();
  await fits(page);
});

test("an administrator edits a category and cannot delete one with products", async ({ page }) => {
  await page.goto("/admin/categories");
  await page.getByRole("button", { name: "Sửa" }).click();
  await expect(page.getByLabel("Tên danh mục")).toHaveValue("Hoa hồng SEO");
  await fits(page);
  await page.getByRole("button", { name: "Lưu danh mục" }).click();
  await expect(page.getByText("Đã lưu danh mục.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Xóa" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xóa danh mục" }).click();
  await expect(page.getByText("Danh mục đang có sản phẩm nên không thể xóa.")).toBeVisible();
});
