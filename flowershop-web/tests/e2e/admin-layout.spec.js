import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test.beforeEach(async ({ context }) => {
  await setTestSession(context, "Admin");
});

const desktopNav = (page) =>
  page.getByRole("navigation", { name: "Điều hướng quản trị", exact: true });
const mobileNav = (page) => page.getByRole("navigation", { name: "Điều hướng quản trị di động" });

test("desktop admin layout exposes all six routes with current page state", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin");
  const nav = desktopNav(page);
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: "Tổng quan" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  for (const [label, path, heading] of [
    ["Danh mục", "/admin/categories", "Quản lý danh mục"],
    ["Sản phẩm", "/admin/products", "Quản lý sản phẩm"],
    ["Đơn hàng", "/admin/orders", "Quản lý đơn hàng"],
    ["Voucher", "/admin/vouchers", "Quản lý voucher"],
    ["Đánh giá", "/admin/reviews", "Quản lý đánh giá"],
  ]) {
    const link = nav.getByRole("link", { name: label });
    await link.click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Tổng quan" })).not.toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});

test("mobile admin disclosure supports keyboard, Escape and navigation", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/admin");
  await expect(desktopNav(page)).toHaveCount(0);
  const summary = page.getByText("Menu quản trị", { exact: true });
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(mobileNav(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(mobileNav(page)).not.toBeVisible();
  await expect(summary).toBeFocused();
  await page.keyboard.press("Enter");
  await mobileNav(page).getByRole("link", { name: "Đơn hàng" }).click();
  await expect(page).toHaveURL("/admin/orders");
  await expect(mobileNav(page)).not.toBeVisible();
  await summary.click();
  await expect(mobileNav(page).getByRole("link", { name: "Đơn hàng" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // One press outside closes the menu and also reaches what was pressed.
  await page.getByRole("link", { name: "Về cửa hàng" }).click();
  await expect(page).toHaveURL("/");
});

test("a press outside closes the mobile admin menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/admin");
  await page.getByText("Menu quản trị", { exact: true }).click();
  await expect(mobileNav(page)).toBeVisible();
  await page.mouse.click(195, 790);
  await expect(mobileNav(page)).toBeHidden();
});

for (const width of [320, 1024]) {
  test(`admin layout fits ${width}px with keyboard skip navigation`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/admin");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await expect(page.getByRole("link", { name: "Đến nội dung quản trị" })).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Đến nội dung quản trị" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
  });
}

test("admin and customer layouts remain isolated", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/admin");
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  await expect(
    page.getByRole("navigation", { name: "Điều hướng di động", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("searchbox", { name: "Từ khóa sản phẩm" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Tổng quan quản trị" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Đơn hàng cần xử lý" })).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("heading", { level: 2, name: "Voucher" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Về cửa hàng" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Điều hướng di động", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Menu quản trị", { exact: true })).toHaveCount(0);
});
