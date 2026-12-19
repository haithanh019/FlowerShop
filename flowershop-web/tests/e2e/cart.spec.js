import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

const productPath = "/products/seo-san-pham-2";

test("a customer adds a product, changes its quantity and removes it", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  await page.goto(productPath);
  const cartLink = page.getByRole("banner").getByRole("link", { name: /^Giỏ hàng/ });
  const buy = page.getByRole("group", { name: "Số lượng mua" });
  await buy.getByRole("button", { name: "Tăng số lượng" }).click();
  await expect(buy.getByLabel("Số lượng", { exact: true })).toHaveValue("2");
  await page.getByRole("button", { name: "Thêm vào giỏ hàng" }).click();
  await expect(page.getByText("Đã thêm vào giỏ hàng.")).toBeVisible();
  await expect(cartLink).toHaveAccessibleName(/2 sản phẩm/);

  await page.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await expect(page).toHaveURL("/cart");
  const items = page.getByRole("main").getByRole("listitem");
  const summary = page.getByRole("region", { name: "Tóm tắt giỏ hàng" });
  await expect(items).toHaveCount(1);
  await expect(summary).toContainText(/900\.000\s*₫/);

  const quantity = items.getByLabel("Số lượng", { exact: true });
  await quantity.fill("4");
  await quantity.press("Enter");
  await expect(summary).toContainText(/1\.800\.000\s*₫/);
  await quantity.fill("9");
  await quantity.press("Enter");
  await expect(page.getByText(/trong kho không đủ/)).toBeVisible();
  await expect(quantity).toHaveValue("4");

  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await items.getByRole("button", { name: /^Xóa/ }).click();
  await expect(page.getByText("Giỏ hàng trống")).toBeVisible();
  await expect(cartLink).toHaveAccessibleName("Giỏ hàng");
});

test("guests are sent to login and administrators cannot buy", async ({ page, context }) => {
  await page.goto(productPath);
  await expect(page.getByRole("link", { name: "Đăng nhập để mua hàng" })).toHaveAttribute(
    "href",
    "/login",
  );
  await setTestSession(context, "Admin");
  await page.goto(productPath);
  await page.getByRole("banner").locator("summary").click();
  await expect(page.getByRole("link", { name: "Quản trị cửa hàng" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thêm vào giỏ hàng" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Đăng nhập để mua hàng" })).toHaveCount(0);
});
