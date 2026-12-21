import { expect, test } from "@playwright/test";

const main = (page) => page.getByRole("main");

for (const width of [320, 768, 1440]) {
  test(`public homepage and local artwork fit a ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(
      main(page).getByRole("heading", { level: 1, name: "Trao hoa, gửi yêu thương" }),
    ).toBeVisible();
    await expect(main(page).getByRole("heading", { level: 1 })).toHaveCount(1);
    const image = main(page).locator('img[src*="home-hero.jpg"]');
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0))
      .toBe(true);
    await expect(image).toHaveAttribute("alt", "");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    const footer = page.getByRole("contentinfo");
    await expect(footer).toBeVisible();
    if (width < 768) {
      const nav = page.getByRole("navigation", { name: "Điều hướng di động" });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect
        .poll(async () => {
          const [f, n] = await Promise.all([footer.boundingBox(), nav.boundingBox()]);
          return Boolean(f && n && f.y + f.height <= n.y + 1);
        })
        .toBe(true);
    }
  });
}

test("homepage shopping links navigate to the existing public pages", async ({ page }) => {
  await page.goto("/");
  const hero = main(page).getByRole("region", { name: "Trao hoa, gửi yêu thương" });
  await hero.getByRole("link", { name: "Chọn hoa ngay" }).click();
  await expect(page).toHaveURL("/products");
  await expect(main(page).getByRole("heading", { level: 1, name: "Sản phẩm" })).toBeVisible();
  await page.goto("/");
  await hero.getByRole("link", { name: "Xem danh mục" }).click();
  await expect(page).toHaveURL("/categories");
  await expect(main(page).getByRole("heading", { level: 1, name: "Danh mục" })).toBeVisible();
  await page.goto("/");
  await main(page).getByRole("link", { name: "Hỗ trợ", exact: true }).click();
  await expect(page).toHaveURL("/support");
  await expect(
    main(page).getByRole("heading", { level: 1, name: "Hỗ trợ khách hàng" }),
  ).toBeVisible();
});

test("the banner changes with its buttons and its links stay reachable", async ({ page }) => {
  await page.goto("/");
  const dot = (number) =>
    main(page).getByRole("button", { name: new RegExp(`^Banner ${number}:`) });
  await expect(dot(1)).toHaveAttribute("aria-current", "true");
  await main(page).getByRole("button", { name: "Banner tiếp theo" }).click();
  await expect(dot(2)).toHaveAttribute("aria-current", "true");
  await dot(3).click();
  await expect(dot(3)).toHaveAttribute("aria-current", "true");
  await main(page).getByRole("link", { name: "Xem hoa được đánh giá cao" }).click();
  await expect(page).toHaveURL("/products?sort=rating-desc");
});

test("developer previews are isolated from the public homepage", async ({ page }) => {
  const names = ["Mẫu thành phần giao diện", "Mẫu phản hồi giao diện", "Mẫu trạng thái dữ liệu"];
  await page.goto("/");
  for (const name of names) await expect(page.getByRole("region", { name })).toHaveCount(0);
  const response = await page.goto("/design-system-preview");
  expect(response?.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /\bnoindex\b/);
  for (const name of names) await expect(page.getByRole("region", { name })).toBeVisible();
});
