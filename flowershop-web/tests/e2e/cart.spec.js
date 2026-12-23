import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";
import { mockHomeProducts } from "../fixtures/home-products.mjs";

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
  await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
  await expect(page.getByText("Đã thêm vào giỏ hàng")).toBeVisible();
  await expect(cartLink).toHaveAccessibleName(/2 sản phẩm/);

  await page.getByRole("button", { name: "Xem giỏ hàng" }).click();
  await expect(page).toHaveURL("/cart");
  const items = page.getByRole("main").getByRole("listitem").filter({ hasText: "Đơn giá" });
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

  // The cart page shows everything itself; elsewhere the mouse opens a preview.
  const preview = page.getByRole("region", { name: "Xem nhanh giỏ hàng" });
  await page.getByRole("banner").getByRole("link", { name: "Danh mục" }).click();
  await expect(page).toHaveURL("/categories");
  await cartLink.hover();
  await expect(preview).toContainText(/1\.800\.000\s*₫/);
  await preview.getByRole("link", { name: "Xem giỏ hàng" }).click();
  await expect(page).toHaveURL("/cart");
  await expect(preview).toBeHidden();

  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await items.getByRole("button", { name: /^Xóa/ }).click();
  await expect(page.getByText("Giỏ hàng trống")).toBeVisible();
  // On a phone the count is in the bar at the bottom.
  await expect(
    page.getByRole("navigation", { name: "Điều hướng di động" }).getByRole("link", {
      name: "Giỏ hàng",
    }),
  ).toHaveAccessibleName("Giỏ hàng");
});

test("a product goes from its picture into the cart", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await mockHomeProducts(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Thêm Sản phẩm SEO 2 vào giỏ hàng" }).first().click();
  await expect(page.getByText("Đã thêm vào giỏ hàng")).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("banner").getByRole("link", { name: /^Giỏ hàng/ }),
  ).toHaveAccessibleName(/1 sản phẩm/);
  await page.getByRole("button", { name: "Xem giỏ hàng" }).click();
  await expect(page).toHaveURL("/cart");
  await page.getByRole("main").getByRole("button", { name: /^Xóa/ }).click();
  await expect(page.getByText("Giỏ hàng trống")).toBeVisible();
});

test("guests are sent to login and administrators cannot buy", async ({ page, context }) => {
  await page.goto(productPath);
  await expect(page.getByRole("link", { name: "Đăng nhập để mua hàng" })).toHaveAttribute(
    "href",
    /^\/login\?next=%2Fproducts%2F/,
  );
  await setTestSession(context, "Admin");
  await page.goto(productPath);
  await page.getByRole("banner").getByLabel("Tài khoản").click();
  await expect(page.getByRole("link", { name: "Quản trị cửa hàng" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thêm vào giỏ", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Đăng nhập để mua hàng" })).toHaveCount(0);
});

const address = {
  addressId: "20000001-0000-4000-8000-000000000001",
  recipientName: "Người Nhận",
  recipientPhone: "0912345678",
  addressLine: "1 Lê Lợi",
  ward: "Phường Hải Đình",
  district: "Thành phố Đồng Hới",
  province: "Tỉnh Quảng Bình",
  countryCode: "VN",
  postalCode: null,
  isDefault: true,
};

// Stays in this file: Playwright runs one file in order, and the cart fixture is shared.
test("a customer orders with a voucher and recovers a lost answer without a second order", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  // The address fixture belongs to addresses.spec.js.
  await page.route("**/api/private/addresses.list", (route) =>
    route.fulfill({
      json: [address],
    }),
  );
  // The Backend stores the order, but the first answer is lost on the way back.
  const requests = [];
  await page.route("**/api/private/orders.checkout", async (route) => {
    requests.push(route.request().postData());
    const response = await route.fetch();
    if (requests.length === 1) await route.abort();
    else await route.fulfill({ response });
  });

  await page.goto(productPath);
  await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
  await page.getByRole("button", { name: "Xem giỏ hàng" }).click();
  await page.getByRole("link", { name: "Tiến hành đặt hàng" }).click();
  await expect(page).toHaveURL("/checkout");
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText(/Phí giao hàng30\.000\s*₫/);
  await expect(summary).toContainText(/Tổng thanh toán480\.000\s*₫/);
  await page.getByRole("button", { name: "Nhập hoặc chọn mã giảm giá" }).click();
  await expect(page.getByLabel("Nhập mã")).toBeFocused();
  await expect(page.getByText("Mã giảm giá của bạn (1)")).toBeVisible();
  await page.getByRole("button", { name: "Dùng mã HOA50" }).click();
  await expect(summary).toContainText(/Tổng thanh toán430\.000\s*₫/);

  await page.setViewportSize({ width: 320, height: 700 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await page.getByRole("button", { name: "Kiểm tra lại" }).click();
  await expect(page.getByRole("heading", { name: "Đặt hàng thành công" })).toBeVisible();
  await expect(page.getByText(/^Mã đơn hàng: FS-/)).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[1]).toBe(requests[0]);
  await page.goto("/checkout");
  await expect(page.getByText("Giỏ hàng trống")).toBeVisible();

  await page.goto("/orders");
  const orders = page.getByRole("list", { name: "Đơn hàng", exact: true });
  await expect(orders.getByRole("listitem")).toHaveCount(1);
  await page.getByRole("link", { name: "Đã hủy" }).click();
  await expect(page).toHaveURL("/orders?status=5");
  await expect(page.getByText("Không có đơn hàng nào")).toBeVisible();
  await page.getByRole("link", { name: "Xem tất cả đơn hàng" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await orders.getByRole("link", { name: "Sản phẩm trong giỏ" }).click();
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]{36}$/);
  await expect(page.getByText("Chờ xác nhận")).toBeVisible();
  // 10:08 UTC is 17:08 in Vietnam.
  await expect(page.getByText(/17:08/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Hủy đơn hàng" }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.getByText("Đã hủy", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hủy đơn hàng" })).toHaveCount(0);

  // The same products again, straight into the cart. The next tests start with an empty one.
  await page.getByRole("button", { name: /^Mua lại/ }).click();
  await expect(page).toHaveURL("/cart");
  await expect(page.getByRole("main").getByText("Sản phẩm trong giỏ").first()).toBeVisible();
  await page.getByRole("button", { name: /^Xóa/ }).first().click();
  await expect(page.getByText("Giỏ hàng trống")).toBeVisible();
});

test("buying at once opens the checkout, and the phone navigation leaves its place there", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  await page.route("**/api/private/addresses.list", (route) => route.fulfill({ json: [address] }));
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(productPath);
  await page.getByRole("button", { name: "Mua ngay" }).click();
  await expect(page).toHaveURL("/checkout");
  const nav = page.getByRole("navigation", { name: "Điều hướng di động" });
  for (const [path, control] of [
    ["/checkout", page.getByRole("button", { name: "Đặt hàng" })],
    ["/cart", page.getByRole("link", { name: "Tiến hành đặt hàng" })],
  ]) {
    await page.goto(path);
    await expect(control).toBeInViewport({ ratio: 1 });
    // Only the cart is a place of the navigation; the checkout has one job.
    if (path === "/checkout") {
      await expect(nav).toBeHidden();
    } else {
      const [box, bar] = await Promise.all([control.boundingBox(), nav.boundingBox()]);
      expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  }
  await page.getByRole("main").getByRole("button", { name: /^Xóa/ }).click();
  await expect(page.getByText("Giỏ hàng trống")).toBeVisible();
});

test("a customer pays by bank transfer and returns to a paid order", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await page.route("**/api/private/addresses.list", (route) => route.fulfill({ json: [address] }));
  await page.route("https://pay.example.test/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Gateway</h1>" }),
  );
  await page.goto(productPath);
  await page.getByRole("button", { name: "Thêm vào giỏ", exact: true }).click();
  await expect(page.getByRole("button", { name: "Xem giỏ hàng" })).toBeVisible();
  await page.goto("/checkout");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole("radio", { name: "Chuyển khoản ngân hàng" }).check();
  await page.getByRole("button", { name: "Đặt hàng" }).click();
  await expect(page.getByRole("heading", { name: "Đơn hàng đang chờ thanh toán" })).toBeVisible();
  const orderPath = await page.getByRole("link", { name: "Xem đơn hàng" }).getAttribute("href");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Thanh toán ngay" }).click();
  await expect(page.getByRole("heading", { name: "Gateway" })).toBeVisible();

  // The gateway adds its own values to the address. They are not proof of anything.
  await page.goto(`${orderPath}?code=00&cancel=false&status=PAID&orderCode=1`);
  await expect(page.getByText(/Đã thanh toán/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Thanh toán ngay" })).toHaveCount(0);
});
