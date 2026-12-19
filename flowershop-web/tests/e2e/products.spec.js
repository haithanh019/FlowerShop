import { expect, test } from "@playwright/test";

const categoryId = "00000001-0000-4000-8000-000000000001";
const product = (number, overrides = {}) => ({
  Id: `${String(number).padStart(8, "0")}-0000-4000-8000-000000000002`,
  Name: `Sản phẩm ${number}`,
  Slug: `san-pham-${number}`,
  Description: null,
  Price: 450000,
  CategoryId: categoryId,
  IsInStock: true,
  CreatedAt: "2026-12-01T08:30:00Z",
  AverageRating: null,
  ReviewCount: 0,
  ...overrides,
});
const collection = (value, count = value.length) => ({ value, "@odata.count": count });
const fulfill = (route, data, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });

test("lists backend products with price, rating and stock", async ({ page }) => {
  await page.route("**/api/bff/products.list**", (route) =>
    fulfill(
      route,
      collection(
        [
          product(1, { Name: "Bó hồng đỏ", AverageRating: 4.5, ReviewCount: 2 }),
          product(2, { Name: "Lan hồ điệp", Price: 1250000, IsInStock: false }),
        ],
        41,
      ),
    ),
  );
  await page.goto("/products");
  const cards = page.getByRole("main").getByRole("listitem");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("Bó hồng đỏ");
  await expect(cards.nth(0)).toContainText("4,5/5 (2 đánh giá)");
  await expect(cards.nth(0)).toContainText(/450\.000\s*₫/);
  await expect(cards.nth(0)).toContainText("Còn hàng");
  await expect(cards.nth(1)).toContainText(/1\.250\.000\s*₫/);
  await expect(cards.nth(1)).toContainText("Chưa có đánh giá");
  await expect(cards.nth(1)).toContainText("Hết hàng");
  await expect(page.getByText("Hiển thị 2 trên 41 sản phẩm")).toBeVisible();
});

test("shows an empty product state", async ({ page }) => {
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([])));
  await page.goto("/products");
  await expect(page.getByText("Chưa có sản phẩm")).toBeVisible();
});

test("recovers from a backend error after an explicit retry", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/bff/products.list**", (route) => {
    calls++;
    return calls === 1
      ? fulfill(route, { status: 502, code: "BACKEND_UNAVAILABLE" }, 502)
      : fulfill(route, collection([product(1)]));
  });
  await page.goto("/products");
  await expect(page.getByRole("alert").filter({ hasText: "Không thể tải dữ liệu" })).toBeVisible();
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Sản phẩm 1" })).toBeVisible();
  expect(calls).toBe(2);
});

for (const [width, columns] of [
  [320, 2],
  [768, 3],
  [1440, 4],
]) {
  test(`product grid uses ${columns} columns and fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/api/bff/products.list**", (route) =>
      fulfill(
        route,
        collection([
          product(1, {
            Name: "Bó hoa hồng và cẩm tú cầu dành cho dịp kỷ niệm đặc biệt",
            Price: 12500000,
          }),
          ...[2, 3, 4, 5].map((number) => product(number)),
        ]),
      ),
    );
    await page.goto("/products");
    const list = page.getByRole("main").getByRole("list");
    await expect(list.getByRole("listitem")).toHaveCount(5);
    expect(
      await list.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length),
    ).toBe(columns);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
