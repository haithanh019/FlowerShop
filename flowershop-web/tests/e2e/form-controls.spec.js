import { expect, test } from "@playwright/test";

test("form controls use compiled semantic tokens and native disabled state", async ({ page }) => {
  await page.goto("/design-system-preview");
  const preview = page.getByRole("region", { name: "Mẫu thành phần giao diện" });
  await expect(preview.getByRole("button", { name: "Kiểm tra mẫu" })).toHaveCSS(
    "background-color",
    "rgb(31, 106, 140)",
  );
  const input = preview.getByRole("textbox", { name: "Tên" });
  await expect(input).toHaveCSS("border-radius", "10px");
  await expect(input).toHaveCSS("border-top-color", "rgb(111, 135, 145)");
  await expect(preview.getByRole("button", { name: "Không khả dụng" })).toBeDisabled();
  const busy = preview.getByRole("button", { name: "Đang xử lý" });
  await expect(busy).toBeDisabled();
  await expect(busy).toHaveAttribute("aria-busy", "true");
});

test("form preview supports validation, correction and reset", async ({ page }) => {
  await page.goto("/design-system-preview");
  const preview = page.getByRole("region", { name: "Mẫu thành phần giao diện" });
  const name = preview.getByRole("textbox", { name: "Tên" });
  const submit = preview.getByRole("button", { name: "Kiểm tra mẫu" });
  await submit.click();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription(/Vui lòng nhập tên/);
  await expect(name).toHaveCSS("border-top-color", "rgb(179, 38, 30)");
  await name.fill("An");
  await preview.getByRole("combobox", { name: "Dịp tặng hoa" }).selectOption("birthday");
  await submit.click();
  await expect(preview.getByRole("status")).toContainText("Dữ liệu hợp lệ");
  await preview.getByRole("button", { name: "Làm mới" }).click();
  await expect(name).toHaveValue("");
  await expect(preview.getByRole("status")).toHaveCount(0);
});

test("mobile form controls support keyboard focus without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/design-system-preview");
  const preview = page.getByRole("region", { name: "Mẫu thành phần giao diện" });
  const name = preview.getByRole("textbox", { name: "Tên" });
  await name.focus();
  await page.keyboard.press("Tab");
  const select = preview.getByRole("combobox", { name: "Dịp tặng hoa" });
  await expect(select).toBeFocused();
  await expect(select).toHaveCSS("outline-style", "solid");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
