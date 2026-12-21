import { expect, test } from "@playwright/test";

const id = (number) => `${String(number).padStart(8, "0")}-0000-4000-8000-000000000001`;
const category = (number, name = `Danh mục ${number}`, slug = `danh-muc-${number}`) => ({
  Id: id(number),
  Name: name,
  Slug: slug,
  Description: `Mô tả cho ${name}.`,
  CreatedAt: "2026-12-01T08:30:00Z",
  UpdatedAt: null,
});
const collection = (value, count = value.length) => ({ value, "@odata.count": count });

async function fulfillCategories(route, data, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(data),
  });
}

test("renders Backend category DTO fields and opens the category slug page", async ({ page }) => {
  await page.route("**/api/bff/categories.list**", (route) =>
    fulfillCategories(route, collection([category(1, "Hoa hồng", "hoa-hong")])),
  );
  await page.route(`**/api/bff/categories.detail/${id(1)}`, (route) =>
    fulfillCategories(route, category(1, "Hoa hồng", "hoa-hong")),
  );
  await page.goto("/categories");
  await expect(page.getByRole("heading", { level: 1, name: "Danh mục sản phẩm" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Hoa hồng" })).toBeVisible();
  await expect(page.getByText("Mô tả cho Hoa hồng.")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Hoa hồng" }).click();
  await expect(page).toHaveURL("/categories/hoa-hong");
});

test("paginates categories using the backend OData skip and top values", async ({ page }) => {
  const items = Array.from({ length: 21 }, (_, index) => category(index + 1));
  const requestedSkips = [];
  await page.route("**/api/bff/categories.list**", async (route) => {
    const url = new URL(route.request().url());
    const skip = Number(url.searchParams.get("$skip"));
    requestedSkips.push(skip);
    await fulfillCategories(route, collection(items.slice(skip, skip + 20), items.length));
  });
  await page.goto("/categories");
  await expect(
    page.getByRole("heading", { level: 2, name: "Danh mục 1", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Trang 1 / 2")).toBeVisible();
  await page.getByRole("button", { name: "Trang tiếp theo" }).click();
  await expect(
    page.getByRole("heading", { level: 2, name: "Danh mục 21", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Trang 2 / 2")).toBeVisible();
  expect(requestedSkips).toContain(0);
  expect(requestedSkips).toContain(20);
});

test("shows a meaningful empty state when the backend returns no categories", async ({ page }) => {
  await page.route("**/api/bff/categories.list**", (route) =>
    fulfillCategories(route, collection([], 0)),
  );
  await page.goto("/categories");
  await expect(page.getByText("Chưa có danh mục")).toBeVisible();
  await expect(page.getByRole("main").getByRole("article").getByRole("link")).toHaveCount(0);
});

test("keeps backend errors safe and retries only after an explicit action", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/bff/categories.list**", async (route) => {
    calls++;
    if (calls === 1) {
      await fulfillCategories(route, { status: 502, code: "BACKEND_UNAVAILABLE" }, 502);
      return;
    }
    await fulfillCategories(route, collection([category(1, "Hoa lan", "hoa-lan")]));
  });
  await page.goto("/categories");
  await expect(page.getByRole("alert").filter({ hasText: "Không thể tải dữ liệu" })).toContainText(
    "Hệ thống đang gặp sự cố.",
  );
  await expect(page.getByText(/stack|SQL|exception/i)).toHaveCount(0);
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Hoa lan" })).toBeVisible();
  expect(calls).toBe(2);
});

test("loads a category detail by its slug with only its own products", async ({ page }) => {
  await page.route("**/api/bff/categories.list**", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("$filter")).toBe("Slug eq 'hoa-hong'");
    await fulfillCategories(route, collection([category(1, "Hoa hồng", "hoa-hong")]));
  });
  await page.route(`**/api/bff/categories.detail/${id(1)}`, (route) =>
    fulfillCategories(route, category(1, "Hoa hồng", "hoa-hong")),
  );
  await page.route("**/api/bff/products.list**", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("$filter")).toBe(`CategoryId eq ${id(1)}`);
    await fulfillCategories(
      route,
      collection([
        {
          Id: id(2),
          Name: "Bó hồng đỏ",
          Slug: "bo-hong-do",
          Description: null,
          Price: 450000,
          CategoryId: id(1),
          IsInStock: true,
          CreatedAt: "2026-12-01T08:30:00Z",
          AverageRating: null,
          ReviewCount: 0,
        },
      ]),
    );
  });
  await page.goto("/categories/hoa-hong");
  await expect(page.getByRole("heading", { level: 1, name: "Hoa hồng" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sản phẩm thuộc danh mục" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Bó hồng đỏ" })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Đường dẫn" }).getByRole("link", { name: "Danh mục" }),
  ).toHaveAttribute("href", "/categories");
});

test("shows a safe not-found state for an unknown category slug", async ({ page }) => {
  await page.route("**/api/bff/categories.list**", (route) =>
    fulfillCategories(route, collection([], 0)),
  );
  await page.goto("/categories/khong-ton-tai");
  await expect(page.getByText("Không tìm thấy danh mục")).toBeVisible();
  await page.getByRole("link", { name: "Quay lại danh mục" }).click();
  await expect(page).toHaveURL("/categories");
});

test("category cards and detail remain usable at a narrow mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/bff/categories.list**", (route) =>
    fulfillCategories(
      route,
      collection([
        category(1, "Những bó hoa dành cho các dịp kỷ niệm đặc biệt và đáng nhớ", "hoa-ky-niem"),
      ]),
    ),
  );
  await page.route(`**/api/bff/categories.detail/${id(1)}`, (route) =>
    fulfillCategories(
      route,
      category(1, "Những bó hoa dành cho các dịp kỷ niệm đặc biệt và đáng nhớ", "hoa-ky-niem"),
    ),
  );
  await page.goto("/categories");
  await expect(
    page.getByRole("heading", { level: 2, name: /Những bó hoa dành cho các dịp kỷ niệm/ }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await page.getByRole("main").getByRole("article").getByRole("link").click();
  await expect(page).toHaveURL("/categories/hoa-ky-niem");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
});
