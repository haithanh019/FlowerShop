import { expect, test } from "@playwright/test";

const preview = (page) => page.getByRole("region", { name: "Mẫu phản hồi giao diện" });

test("native modal supports Escape and restores focus to its opener", async ({ page }) => {
  await page.goto("/design-system-preview");
  const trigger = preview(page).getByRole("button", { name: "Mở cửa sổ mẫu" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Cửa sổ mẫu" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription("Minh họa cửa sổ thông tin.");
  await expect(dialog.getByRole("button", { name: "Đóng" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("confirmation starts with cancel focus and confirms only on explicit action", async ({
  page,
}) => {
  await page.goto("/design-system-preview");
  const trigger = preview(page).getByRole("button", { name: "Mở xác nhận mẫu" });
  await trigger.click();
  const dialog = page.getByRole("alertdialog", { name: "Xác nhận thao tác mẫu" });
  const cancel = dialog.getByRole("button", { name: "Hủy" });
  const confirm = dialog.getByRole("button", { name: "Xác nhận mẫu" });
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Đã xác nhận mẫu.", { exact: true })).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Đã xác nhận mẫu.", { exact: true })).toBeVisible();
});

test("toast uses semantic colors and provides a localized dismiss action", async ({ page }) => {
  await page.goto("/design-system-preview");
  await preview(page).getByRole("button", { name: "Hiện lỗi mẫu" }).click();
  const message = page.getByText("Lỗi mẫu.", { exact: true });
  await expect(message).toBeVisible();
  const toast = page.locator("[data-sonner-toast]").filter({ has: message });
  const icon = toast.locator("[data-icon]");
  await expect(icon).toHaveCSS("background-color", "rgb(253, 236, 234)");
  await expect(icon).toHaveCSS("color", "rgb(179, 38, 30)");
  await toast.getByRole("button", { name: "Đóng thông báo" }).click();
  await expect(message).toHaveCount(0);
});

test("semantic badges and modal fit a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/design-system-preview");
  const badge = preview(page).getByText("Còn hàng", { exact: true });
  await expect(badge).toHaveCSS("background-color", "rgb(231, 243, 233)");
  await expect(badge).toHaveCSS("color", "rgb(40, 98, 59)");
  await preview(page).getByRole("button", { name: "Mở xác nhận mẫu" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await dialog.getByRole("button", { name: "Hủy" }).click();
  await expect(dialog).toHaveCount(0);
});
