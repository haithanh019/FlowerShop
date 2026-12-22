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
  const cards = page.getByRole("list", { name: "Danh sách sản phẩm" }).getByRole("listitem");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("Bó hồng đỏ");
  await expect(cards.nth(0)).toContainText("4,5/5 (2 đánh giá)");
  await expect(cards.nth(0)).toContainText(/450\.000\s*₫/);
  await expect(cards.nth(0)).not.toContainText("Hết hàng");
  await expect(cards.nth(1)).toContainText(/1\.250\.000\s*₫/);
  await expect(cards.nth(1)).toContainText("Hết hàng");
  await expect(page.getByText("Hiển thị 1–2 trên 41 sản phẩm")).toBeVisible();
});

test("shows only matching products and returns to the full list", async ({ page }) => {
  await page.route("**/api/bff/products.list**", (route) => {
    const filter = new URL(route.request().url()).searchParams.get("$filter");
    const all = [product(1, { Name: "Bó hồng đỏ" }), product(2, { Name: "Lan hồ điệp" })];
    return fulfill(route, collection(filter === "contains(Name,'hồng')" ? [all[0]] : all));
  });
  await page.goto(`/products?q=${encodeURIComponent("hồng")}`);
  const cards = page.getByRole("list", { name: "Danh sách sản phẩm" }).getByRole("listitem");
  await expect(page.getByRole("heading", { level: 1, name: "Kết quả tìm kiếm" })).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Bó hồng đỏ");
  await page.getByRole("link", { name: "Xem tất cả sản phẩm" }).click();
  await expect(page).toHaveURL("/products");
  await expect(page.getByRole("heading", { level: 1, name: "Sản phẩm" })).toBeVisible();
  await expect(cards).toHaveCount(2);
});

test("keeps the page usable for an unusual keyword at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([])));
  const response = await page.goto(`/products?q=%01${"a".repeat(248)}${encodeURIComponent("🌸")}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByText("Không tìm thấy sản phẩm phù hợp")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("filters and sorts through the URL and restores them on reload and back", async ({ page }) => {
  let params;
  await page.route("**/api/bff/categories.list**", (route) =>
    fulfill(
      route,
      collection([
        {
          Id: categoryId,
          Name: "Hoa hồng",
          Slug: "hoa-hong",
          Description: null,
          CreatedAt: "2026-12-01T08:30:00Z",
          UpdatedAt: null,
        },
      ]),
    ),
  );
  await page.route("**/api/bff/products.list**", (route) => {
    const current = new URL(route.request().url()).searchParams;
    // The category chips ask for one product each.
    if (current.get("$top") !== "1") params = current;
    return fulfill(route, collection([product(1)]));
  });
  await page.goto("/products?q=lan");
  await page.getByRole("link", { name: "Hoa hồng" }).click();
  await expect(page).toHaveURL(/categoryId=/);
  await page.getByLabel("Giá từ (₫)").fill("500000");
  await page.getByLabel("Giá đến (₫)").fill("100000");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page.getByText("Giá đến phải lớn hơn hoặc bằng giá từ.")).toBeVisible();
  await expect(page).not.toHaveURL(/Price/);
  await page.getByLabel("Giá đến (₫)").fill("900000");
  await page.getByRole("button", { name: "Áp dụng" }).click();
  await expect(page).toHaveURL(/maxPrice=900000/);
  await page.getByRole("link", { name: "Còn hàng" }).click();
  await expect(page).toHaveURL(/inStock=true/);
  await page.getByLabel("Sắp xếp sản phẩm").selectOption("Giá thấp đến cao");
  await expect(page).toHaveURL(/sort=price-asc/);
  const filter = `CategoryId eq ${categoryId} and contains(Name,'lan') and Price ge 500000 and Price le 900000 and IsInStock eq true`;
  await expect.poll(() => params.get("$orderby")).toBe("Price asc,Id asc");
  expect(params.get("$filter")).toBe(filter);
  await page.reload();
  await expect(page.getByRole("link", { name: "Hoa hồng" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(page.getByLabel("Giá từ (₫)")).toHaveValue("500000");
  await expect(page.getByRole("link", { name: "Còn hàng" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.getByRole("link", { name: "Xóa bộ lọc" }).click();
  await expect(page).toHaveURL("/products?q=lan&sort=price-asc");
  await page.goBack();
  await expect(page.getByLabel("Giá từ (₫)")).toHaveValue("500000");
  await expect(page.getByLabel("Sắp xếp sản phẩm")).toHaveValue("price-asc");
});

test("pages through products with shareable URLs", async ({ page }) => {
  const all = Array.from({ length: 41 }, (_, index) => product(index + 1));
  await page.route("**/api/bff/products.list**", (route) => {
    const skip = Number(new URL(route.request().url()).searchParams.get("$skip"));
    return fulfill(route, collection(all.slice(skip, skip + 20), all.length));
  });
  await page.goto("/products");
  await expect(page.getByText("Hiển thị 1–20 trên 41 sản phẩm")).toBeVisible();
  await expect(page.getByRole("link", { name: "Trang trước" })).toHaveCount(0);
  await page.getByRole("link", { name: "Trang tiếp theo" }).click();
  await expect(page).toHaveURL("/products?page=2");
  await expect(page.getByText("Hiển thị 21–40 trên 41 sản phẩm")).toBeVisible();
  await page.getByRole("link", { name: "Trang tiếp theo" }).click();
  await expect(page.getByText("Hiển thị 41–41 trên 41 sản phẩm")).toBeVisible();
  await expect(page.getByRole("link", { name: "Trang tiếp theo" })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByText("Trang 2 / 3")).toBeVisible();
  await page.goto("/products?page=9");
  await page.getByRole("link", { name: "Về trang đầu" }).click();
  await expect(page).toHaveURL("/products");
});

test("open filters fit a 320px viewport and ignore invalid URL values", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/bff/products.list**", (route) =>
    fulfill(route, collection([product(1)])),
  );
  const response = await page.goto("/products?minPrice=abc&sort=x&page=-1&inStock=true");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("button", { name: "Áp dụng" })).toBeHidden();
  await page.getByRole("button", { name: "Bộ lọc 1" }).click();
  await expect(page.getByLabel("Giá từ (₫)")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Áp dụng" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("opens a product from its card and reaches its category", async ({ page }) => {
  const rose = product(1, {
    Name: "Bó hồng đỏ",
    Slug: "bo-hong-do",
    Description: "Mười hai đóa hồng.\nGói giấy kraft.",
  });
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([rose])));
  await page.route(`**/api/bff/products.detail/${rose.Id}`, (route) => fulfill(route, rose));
  await page.route(`**/api/bff/categories.detail/${categoryId}`, (route) =>
    fulfill(route, {
      Id: categoryId,
      Name: "Hoa hồng",
      Slug: "hoa-hong",
      Description: null,
      CreatedAt: "2026-12-01T08:30:00Z",
      UpdatedAt: null,
    }),
  );
  await page.goto("/products");
  // Click the middle of the card, not the name: the whole card is the target.
  await page.getByRole("list", { name: "Danh sách sản phẩm" }).getByRole("listitem").click();
  await expect(page).toHaveURL("/products/bo-hong-do");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Bó hồng đỏ" })).toBeVisible();
  await expect(main.getByText("Gói giấy kraft.")).toBeVisible();
  await expect(main.getByRole("link", { name: "Hoa hồng" })).toHaveAttribute(
    "href",
    "/categories/hoa-hong",
  );
  await page.goBack();
  await expect(page).toHaveURL("/products");
});

test("handles unknown and impossible product slugs", async ({ page }) => {
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([])));
  await page.goto("/products/khong-ton-tai");
  await expect(page.getByText("Không tìm thấy sản phẩm")).toBeVisible();
  const response = await page.goto(`/products/${"a".repeat(251)}`);
  expect(response?.status()).toBe(404);
});

test("product detail fits a 320px viewport with long content", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const long = product(1, {
    Name: "Hoa".repeat(40),
    Description: "a".repeat(400),
    Price: 999999999,
  });
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([long])));
  await page.route(`**/api/bff/products.detail/${long.Id}`, (route) => fulfill(route, long));
  await page.goto("/products/san-pham-1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("switches product images by thumbnail and by swiping", async ({ page }) => {
  const rose = product(1);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("https://images.example.test/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"/>',
    }),
  );
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([rose])));
  await page.route(`**/api/bff/products.detail/${rose.Id}`, (route) => fulfill(route, rose));
  await page.route(`**/api/bff/products.images/${rose.Id}`, (route) =>
    fulfill(
      route,
      [1, 2, 3, 4, 5, 6].map((number) => ({
        id: `0000000${number}-0000-4000-8000-000000000003`,
        productId: rose.Id,
        imageUrl: `https://images.example.test/${number}.svg`,
        isPrimary: number === 1,
        sortOrder: number,
        createdAt: "2026-12-01T08:30:00",
      })),
    ),
  );
  await page.goto("/products/san-pham-1");
  const main = page.getByRole("main");
  const first = main.getByRole("img", { name: "Sản phẩm 1 – ảnh 1/6" });
  await expect(first).toBeVisible();
  // On a phone the picture is square, reaches both edges and carries the way back and the cart.
  const box = await first.boundingBox();
  expect(box.x).toBe(0);
  expect(box.width).toBe(320);
  expect(box.height).toBe(320);
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Điều hướng di động" })).toBeHidden();
  await expect(main.getByRole("button", { name: "Quay lại" })).toBeInViewport();
  await expect(main.getByRole("link", { name: /^Giỏ hàng/ })).toBeInViewport();
  await expect(main.getByRole("button", { name: "Xem ảnh 2" })).toBeHidden();
  await first.evaluate((image) => image.closest("ul").scrollTo({ left: 320 }));
  await expect(main.getByText("2/6", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole("banner")).toBeVisible();
  await main.getByRole("button", { name: "Xem ảnh 3" }).focus();
  await page.keyboard.press("Enter");
  await expect(main.getByRole("img", { name: "Sản phẩm 1 – ảnh 3/6" })).toBeInViewport({
    ratio: 0.9,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("filters and pages public reviews and fits 320px", async ({ page }) => {
  const rose = product(1, { AverageRating: 4.8, ReviewCount: 12 });
  const review = (number, rating) => ({
    reviewId: `${String(number).padStart(8, "0")}-0000-4000-8000-000000000004`,
    rating,
    comment: `Nhận xét ${number} ${"a".repeat(200)}`,
    reviewerLabel: "Customer",
    createdAtUtc: "2026-12-01T08:30:00Z",
    updatedAtUtc: null,
  });
  const all = Array.from({ length: 12 }, (_, index) => review(index + 1, index < 10 ? 5 : 4));
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([rose])));
  await page.route(`**/api/bff/products.detail/${rose.Id}`, (route) => fulfill(route, rose));
  await page.route(`**/api/bff/products.reviewSummary/${rose.Id}`, (route) =>
    fulfill(route, {
      productId: rose.Id,
      averageRating: 4.8,
      reviewCount: 12,
      oneStarCount: 0,
      twoStarCount: 0,
      threeStarCount: 0,
      fourStarCount: 2,
      fiveStarCount: 10,
    }),
  );
  await page.route(`**/api/bff/products.reviews/${rose.Id}?**`, (route) => {
    const params = new URL(route.request().url()).searchParams;
    const current = Number(params.get("page"));
    const rating = params.get("rating");
    const matches = all.filter((item) => rating === null || item.rating === Number(rating));
    return fulfill(route, {
      items: matches.slice((current - 1) * 10, current * 10),
      page: current,
      pageSize: 10,
      totalCount: matches.length,
      totalPages: Math.ceil(matches.length / 10),
    });
  });
  await page.goto("/products/san-pham-1");
  const items = page.getByRole("list", { name: "Danh sách đánh giá" }).getByRole("listitem");
  await expect(items).toHaveCount(10);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Trang tiếp theo" }).click();
  await expect(items).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Tất cả đánh giá" })).toBeInViewport();
  await page.getByRole("button", { name: "5 sao: 10 đánh giá" }).click();
  await expect(page.getByRole("heading", { name: "Đánh giá 5 sao" })).toBeVisible();
  await expect(items).toHaveCount(10);
  await expect(page.getByRole("navigation", { name: "Phân trang đánh giá" })).toHaveCount(0);
});

test("shows an empty product state", async ({ page }) => {
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([])));
  await page.goto("/products");
  await expect(page.getByText("Chưa có sản phẩm")).toBeVisible();
});

test("recovers from a backend error after an explicit retry", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/bff/products.list**", (route) => {
    // The category chips ask for one product each.
    if (/top=1(&|$)/.test(route.request().url())) return fulfill(route, collection([]));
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
    const list = page.getByRole("list", { name: "Danh sách sản phẩm" });
    await expect(list.getByRole("listitem")).toHaveCount(5);
    expect(
      await list.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length),
    ).toBe(columns);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test("cards rise into view on scrolling and stay still with reduced motion", async ({ page }) => {
  const products = Array.from({ length: 20 }, (_, index) => product(index + 1));
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection(products)));
  await page.goto("/products");
  const cards = page.getByRole("list", { name: "Danh sách sản phẩm" }).getByRole("listitem");
  await expect(cards).toHaveCount(20);
  await expect(cards.first()).toHaveCSS("opacity", "1");
  await expect(cards.last()).toHaveCSS("opacity", "0");
  await cards.last().scrollIntoViewIfNeeded();
  await expect(cards.last()).toHaveCSS("opacity", "1");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(cards.last()).toHaveCSS("opacity", "1");
  await expect(page.getByRole("main")).toHaveCSS("animation-duration", "0s");
});

test("a product photo fades in once it is loaded", async ({ page }) => {
  const rose = product(1);
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("https://images.example.test/**", async (route) => {
    await held;
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"/>',
    });
  });
  await page.route("**/api/bff/products.list**", (route) => fulfill(route, collection([rose])));
  await page.route(`**/api/bff/products.detail/${rose.Id}`, (route) => fulfill(route, rose));
  await page.route(`**/api/bff/products.images/${rose.Id}`, (route) =>
    fulfill(route, [
      {
        id: "00000001-0000-4000-8000-000000000003",
        productId: rose.Id,
        imageUrl: "https://images.example.test/1.svg",
        isPrimary: true,
        sortOrder: 1,
        createdAt: "2026-12-01T08:30:00",
      },
    ]),
  );
  await page.goto("/products/san-pham-1");
  const photo = page.getByRole("main").getByRole("img", { name: "Sản phẩm 1", exact: true });
  await expect(photo).toHaveCSS("opacity", "0");
  release();
  await expect(photo).toHaveCSS("opacity", "1");
});
