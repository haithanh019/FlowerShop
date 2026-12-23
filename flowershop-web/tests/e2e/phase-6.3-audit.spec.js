import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

const customerMobile = (page) =>
  page.getByRole("navigation", { name: "Điều hướng di động", exact: true });
const adminDesktop = (page) =>
  page.getByRole("navigation", { name: "Điều hướng quản trị", exact: true });
const adminMobile = (page) => page.getByRole("navigation", { name: "Điều hướng quản trị di động" });

async function expectNoOverflow(page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
}

async function expectPageStructure(page, path, title) {
  const response = await page.goto(path);
  expect(response?.ok(), `Page response: ${path}`).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expectNoOverflow(page);
}

async function expectNamedControls(scope) {
  for (const role of ["link", "button", "textbox", "searchbox", "combobox"]) {
    for (const control of await scope.getByRole(role).all()) {
      await expect(control).toHaveAccessibleName(/\S/);
    }
  }
}

for (const width of [767, 768, 1023, 1024]) {
  test(`customer and admin breakpoints remain consistent at ${width}px`, async ({
    page,
    context,
  }) => {
    await setTestSession(context, "Admin");
    await page.setViewportSize({ width, height: 800 });
    await expectPageStructure(page, "/", "Trao hoa, gửi yêu thương");
    if (width < 768) {
      await expect(customerMobile(page)).toBeVisible();
    } else {
      await expect(customerMobile(page)).toHaveCount(0);
    }
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expectPageStructure(page, "/admin", "Tổng quan quản trị");
    await expect(customerMobile(page)).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    if (width < 768) {
      await expect(adminMobile(page)).toBeVisible();
      await expect(adminDesktop(page)).toHaveCount(0);
    } else {
      await expect(adminDesktop(page)).toBeVisible();
      await expect(adminMobile(page)).toHaveCount(0);
    }
  });
}

test("all six storefront routes expose meaningful landmarks and named controls on mobile", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 800 });
  for (const [path, title] of [
    ["/", "Trao hoa, gửi yêu thương"],
    ["/products", "Sản phẩm"],
    ["/categories", "Danh mục"],
    ["/cart", "Giỏ hàng"],
    ["/support", "Hỗ trợ khách hàng"],
    ["/policies", "Chính sách cửa hàng"],
  ]) {
    await expectPageStructure(page, path, title);
    const header = page.getByRole("banner");
    const footer = page.getByRole("contentinfo");
    await expect(header).toHaveCount(1);
    await expect(footer).toHaveCount(1);
    await expect(customerMobile(page)).toBeVisible();
    await expect(header.getByRole("link", { name: "Đến nội dung chính" })).toHaveAttribute(
      "href",
      "#main-content",
    );
    await expect(page.getByRole("main")).toHaveAttribute("id", "main-content");
    await expectNamedControls(header);
    await expectNamedControls(page.getByRole("main"));
    await expectNamedControls(footer);
    await expectNamedControls(customerMobile(page));
  }
});

test("all six admin routes retain isolated landmarks, metadata and current navigation", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Admin");
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [path, title, label] of [
    ["/admin", "Tổng quan quản trị", "Tổng quan"],
    ["/admin/categories", "Quản lý danh mục", "Danh mục"],
    ["/admin/products", "Quản lý sản phẩm", "Sản phẩm"],
    ["/admin/orders", "Quản lý đơn hàng", "Đơn hàng"],
    ["/admin/vouchers", "Quản lý voucher", "Voucher"],
    ["/admin/reviews", "Quản lý đánh giá", "Đánh giá"],
  ]) {
    await expectPageStructure(page, path, title);
    const header = page.getByRole("banner");
    const nav = adminDesktop(page);
    await expect(header).toHaveCount(1);
    await expect(nav).toBeVisible();
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByRole("main")).toHaveAttribute("id", "admin-main-content");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /\bnoindex\b/);
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    await expect(customerMobile(page)).toHaveCount(0);
    await expectNamedControls(header);
    await expectNamedControls(nav);
    await expectNamedControls(page.getByRole("main"));
  }
});

test("auth placeholders and global not-found page retain their own accessible content", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const [path, title] of [
    ["/login", "Đăng nhập"],
    ["/register", "Đăng ký"],
  ]) {
    await expectPageStructure(page, path, title);
    await expect(page.getByRole("banner")).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    await expect(customerMobile(page)).toHaveCount(0);
    await expectNamedControls(page.getByRole("main"));
  }
  await page.goto("/phase-6-3-audit-missing-route");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(0);
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  await expect(customerMobile(page)).toHaveCount(0);
  await expectNoOverflow(page);
  await page.getByRole("link", { name: "Về trang chủ" }).click();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Trao hoa, gửi yêu thương" }),
  ).toBeVisible();
});

test("confirmation remains usable in a short landscape viewport", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/design-system-preview");
  const trigger = page
    .getByRole("region", { name: "Mẫu phản hồi giao diện" })
    .getByRole("button", { name: "Mở xác nhận mẫu" });
  await trigger.click();
  const dialog = page.getByRole("alertdialog", { name: "Xác nhận thao tác mẫu" });
  await expect(dialog).toBeVisible();
  await expect.poll(() => dialog.evaluate((element) => element.matches(":modal"))).toBe(true);
  await expect
    .poll(async () => {
      const bounds = await dialog.boundingBox();
      return Boolean(
        bounds &&
        bounds.x >= -1 &&
        bounds.y >= -1 &&
        bounds.x + bounds.width <= 668 &&
        bounds.y + bounds.height <= 376,
      );
    })
    .toBe(true);
  const cancel = dialog.getByRole("button", { name: "Hủy" });
  await expect(cancel).toBeFocused();
  await expect(cancel).toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Xác nhận mẫu" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expectNoOverflow(page);
});
