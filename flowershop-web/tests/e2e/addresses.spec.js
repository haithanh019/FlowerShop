import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

async function saveForm(page, values) {
  // An opening form moves the focus to its first field; text filled before that lands in it.
  if (Object.keys(values).length) {
    await expect(page.getByLabel(/^Tên người nhận/)).toBeFocused();
  }
  for (const [label, value] of Object.entries(values)) {
    const field = page.getByLabel(new RegExp(`^${label}`));
    if (areaLabels.includes(label)) await field.selectOption(value);
    else await field.fill(value);
  }
  await page.getByRole("button", { name: "Lưu địa chỉ" }).click();
}
const place = {
  "Điện thoại người nhận": "0912 345 678",
  "Tỉnh/Thành phố": "Tỉnh Quảng Bình",
  "Quận/Huyện": "Thành phố Đồng Hới",
  "Phường/Xã": "Phường Hải Đình",
};
const areaLabels = ["Tỉnh/Thành phố", "Quận/Huyện", "Phường/Xã"];
const AREAS = {
  "": [{ code: 44, name: "Tỉnh Quảng Bình" }],
  "?province=44": [{ code: 450, name: "Thành phố Đồng Hới" }],
  "?district=450": [{ code: 18859, name: "Phường Hải Đình" }],
};

test("a customer adds, edits, promotes and removes addresses", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await page.route("**/api/provinces**", (route) =>
    route.fulfill({ json: AREAS[new URL(route.request().url()).search] }),
  );
  await page.goto("/account");
  const section = page.getByRole("region", { name: "Địa chỉ nhận hàng" });
  const items = section.getByRole("listitem");
  const add = section.getByRole("button", { name: "Thêm địa chỉ" });
  await expect(section.getByText("Chưa có địa chỉ")).toBeVisible();

  await add.click();
  await expect(page.getByLabel(/^Tên người nhận/)).toBeFocused();
  // The profile fills the name.
  await expect(page.getByLabel(/^Tên người nhận/)).not.toHaveValue("");
  await page.getByLabel(/^Tên người nhận/).fill("");
  await saveForm(page, {});
  await expect(section.getByText("Vui lòng nhập tên người nhận.")).toBeVisible();
  await saveForm(page, { ...place, "Tên người nhận": "An", "Số nhà": "1 Lê Lợi" });
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("Mặc định");
  await expect(section.getByRole("heading", { name: "Địa chỉ nhận hàng" })).toBeFocused();

  await add.click();
  await saveForm(page, { ...place, "Tên người nhận": "Bình", "Số nhà": "2 Hai Bà Trưng" });
  await expect(items).toHaveCount(2);

  await items.nth(1).getByRole("button", { name: "Sửa" }).click();
  await saveForm(page, { "Số nhà": "3 Nguyễn Huệ" });
  await expect(items.nth(1)).toContainText(
    "3 Nguyễn Huệ, Phường Hải Đình, Thành phố Đồng Hới, Tỉnh Quảng Bình",
  );

  await items.nth(1).getByRole("button", { name: "Đặt làm mặc định" }).click();
  await expect(items.first()).toContainText("Bình");
  await expect(items.first()).toContainText("Mặc định");

  const dialog = page.getByRole("alertdialog", { name: "Xóa địa chỉ?" });
  await items.first().getByRole("button", { name: "Xóa" }).click();
  await dialog.getByRole("button", { name: "Hủy" }).click();
  await expect(dialog).toBeHidden();
  await expect(items).toHaveCount(2);
  await items.first().getByRole("button", { name: "Xóa" }).click();
  await dialog.getByRole("button", { name: "Xóa địa chỉ" }).click();
  await expect(dialog).toBeHidden();
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText("An");
  await expect(items.first()).toContainText("Mặc định");

  await page.setViewportSize({ width: 320, height: 700 });
  await items.first().getByRole("button", { name: "Sửa" }).click();
  await expect(page.getByLabel(/^Tên người nhận/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
