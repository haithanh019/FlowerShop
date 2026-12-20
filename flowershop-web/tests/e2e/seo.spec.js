import { expect, test } from "@playwright/test";
import { APP_ORIGIN } from "../fixtures/auth-fixture.mjs";

const productPath = `/products/${encodeURIComponent("seo-hoa-cưới")}`;
const canonical = (page) => page.locator('link[rel="canonical"]');
const robots = (page) => page.locator('meta[name="robots"]');

test("renders product content, metadata and structured data on the server", async ({
  page,
  request,
}) => {
  const html = await (await request.get(productPath)).text();
  expect(html).toContain("Bó hồng SEO</h1>");
  expect(html).not.toContain("<script>alert(1)");

  const lookups = [];
  page.on("request", (item) => {
    const url = new URL(item.url());
    const filter = url.searchParams.get("$filter") ?? "";
    // Other flowers of the category are a separate question.
    if (url.pathname === "/api/bff/products.list" && !filter.startsWith("CategoryId")) {
      lookups.push(item.url());
    }
    if (url.pathname.startsWith("/api/bff/products.detail")) lookups.push(item.url());
  });
  await page.goto(productPath);
  await expect(page).toHaveTitle("Bó hồng SEO | FlowerShop");
  await expect(page.getByRole("heading", { level: 1, name: "Bó hồng SEO" })).toBeVisible();
  await expect(canonical(page)).toHaveAttribute("href", `${APP_ORIGIN}${productPath}`);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Bó hồng SEO | FlowerShop",
  );
  const data = JSON.parse(
    await page.locator('script[type="application/ld+json"]').first().textContent(),
  );
  expect(data).toMatchObject({ "@type": "Product", name: "Bó hồng SEO" });
  // The server render already supplied the product, so the browser does not ask for it again.
  expect(lookups).toEqual([]);
});

test("renders category metadata on the server", async ({ page }) => {
  await page.goto("/categories/seo-hoa-hong?page=2");
  await expect(page).toHaveTitle("Hoa hồng SEO | FlowerShop");
  await expect(canonical(page)).toHaveAttribute(
    "href",
    `${APP_ORIGIN}/categories/seo-hoa-hong?page=2`,
  );
});

for (const [path, message] of [
  ["/products/seo-khong-co", "Không tìm thấy sản phẩm"],
  ["/products/%01", "Không tìm thấy sản phẩm"],
  ["/categories/seo-khong-co", "Không tìm thấy danh mục"],
  [`/categories/${"a".repeat(251)}`, "Không tìm thấy danh mục"],
]) {
  test(`answers 404 inside the storefront for ${path.slice(0, 30)}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });
}

test("indexes plain product pages but not search or filter variations", async ({ page }) => {
  await page.goto("/products?page=2");
  await expect(canonical(page)).toHaveAttribute("href", `${APP_ORIGIN}/products?page=2`);
  await expect(robots(page)).toHaveCount(0);
  await page.goto("/products?q=lan");
  await expect(page).toHaveTitle("Kết quả tìm kiếm: lan | FlowerShop");
  await expect(robots(page)).toHaveAttribute("content", "noindex, follow");
  await expect(canonical(page)).toHaveCount(0);
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    await expect(robots(page)).toHaveAttribute("content", "noindex, nofollow");
  }
});

test("publishes robots.txt and a sitemap of the whole catalog", async ({ request }) => {
  const rules = await (await request.get("/robots.txt")).text();
  expect(rules).toContain("Disallow: /admin");
  expect(rules).toContain(`Sitemap: ${APP_ORIGIN}/sitemap.xml`);

  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const urls = [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  // 5 static pages, 1 category and 21 products across two Backend pages.
  expect(urls).toHaveLength(27);
  expect(urls).toContain(`${APP_ORIGIN}/policies`);
  expect(urls).toContain(`${APP_ORIGIN}/categories/seo-hoa-hong`);
  expect(urls).toContain(`${APP_ORIGIN}${productPath}`);
  expect(urls).toContain(`${APP_ORIGIN}/products/seo-san-pham-21`);
});

for (const path of ["/support", "/policies"]) {
  test(`${path} is a finished page that fits 320px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("heading", { level: 2 }).first()).toBeVisible();
    await expect(page.getByText("Chức năng đang được phát triển.")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
