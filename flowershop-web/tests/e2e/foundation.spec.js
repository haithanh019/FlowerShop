import { expect, test } from "@playwright/test";

test("homepage renders with Vietnamese metadata", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("FlowerShop");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(
    page.getByRole("heading", { level: 1, name: "Trao hoa, gửi yêu thương" }),
  ).toBeVisible();
  await expect(page.getByText("Cửa hàng hoa trực tuyến", { exact: true })).toBeVisible();
});

test("unknown route displays not found and returns home", async ({ page }) => {
  await page.goto("/test-not-found");

  await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
  await page.getByRole("link", { name: "Về trang chủ" }).click();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Trao hoa, gửi yêu thương" }),
  ).toBeVisible();
});
