import { expect, test } from "@playwright/test";

const preview = (page) => page.getByRole("region", { name: "Mẫu trạng thái dữ liệu" });

test("product skeletons reserve space and use compiled semantic styles", async ({ page }) => {
  await page.goto("/design-system-preview");
  const grid = preview(page).getByTestId("product-skeleton-grid");
  await expect(grid.locator(":scope > div")).toHaveCount(3);
  const image = grid.locator(".aspect-square").first();
  await expect(image).toHaveCSS("background-color", "rgb(220, 221, 213)");
  await expect(image).toHaveCSS("aspect-ratio", "1 / 1");
  await expect(preview(page).getByRole("status")).toHaveText("Đang tải danh sách sản phẩm...");
});

test("loading and skeleton animations respect reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/design-system-preview");
  const region = preview(page);
  const skeleton = region.getByTestId("product-skeleton-grid").locator(".aspect-square").first();
  await expect(skeleton).toHaveCSS("animation-name", "none");
  await region.getByRole("button", { name: "Loading" }).click();
  const status = region.getByRole("status");
  await expect(status).toHaveText("Đang tải sản phẩm...");
  const spinner = status.locator("[aria-hidden='true']");
  await expect(spinner).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(spinner).toHaveCSS("animation-name", /spin/);
  await region.getByRole("button", { name: "Skeleton" }).click();
  await expect(skeleton).toHaveCSS("animation-name", /pulse/);
});

test("empty and error states support explicit keyboard actions", async ({ page }) => {
  await page.goto("/design-system-preview");
  const region = preview(page);
  await region.getByRole("button", { name: "Empty" }).click();
  await expect(region.getByText("Chưa có sản phẩm")).toBeVisible();
  await region.getByRole("button", { name: "Error" }).click();
  await expect(region.getByRole("alert")).toContainText("Không thể kết nối đến hệ thống.");
  const retry = region.getByRole("button", { name: "Thử lại" });
  await retry.focus();
  await expect(retry).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(region.getByRole("status")).toHaveText("Đã thử lại thành công (chỉ minh họa).");
  await expect(region.getByRole("alert")).toHaveCount(0);
});

test("all preview states fit a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/design-system-preview");
  const region = preview(page);
  for (const mode of ["Loading", "Skeleton", "Empty", "Error"]) {
    const trigger = region.getByRole("button", { name: mode });
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-pressed", "true");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
});
