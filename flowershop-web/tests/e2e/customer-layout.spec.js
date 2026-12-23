import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

const mobileNav = (page) => page.getByRole("navigation", { name: "Điều hướng di động" });

test("desktop footer exposes real route placeholders and hides mobile navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toBeVisible();
  await expect(mobileNav(page)).toHaveCount(0);
  await footer.getByRole("link", { name: "Hỗ trợ khách hàng" }).click();
  await expect(page).toHaveURL("/support");
  await expect(page.getByRole("heading", { level: 1, name: "Hỗ trợ khách hàng" })).toBeVisible();
  await footer.getByRole("link", { name: "Chính sách cửa hàng" }).click();
  await expect(page).toHaveURL("/policies");
  await expect(page.getByRole("heading", { level: 1, name: "Chính sách cửa hàng" })).toBeVisible();
});

test("the footer starts below the first screen on short and still loading pages", async ({
  page,
}) => {
  await page.route("**/api/bff/products.list**", () => {});
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const path of ["/policies", "/products"]) {
      await page.goto(path);
      const box = await page.getByRole("contentinfo").boundingBox();
      expect(box.y).toBeGreaterThanOrEqual(height);
    }
  }
});

test("mobile navigation links remain usable and reflect the current route", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  const nav = mobileNav(page);
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: "Trang chủ" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await nav.getByRole("link", { name: "Sản phẩm" }).click();
  await expect(page).toHaveURL("/products");
  await expect(nav.getByRole("link", { name: "Sản phẩm" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Giỏ hàng" }).click();
  await expect(page).toHaveURL("/cart");
  await expect(nav.getByRole("link", { name: "Giỏ hàng" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1, name: "Giỏ hàng" })).toBeVisible();
  await nav.getByRole("link", { name: "Tài khoản" }).click();
  await expect(page).toHaveURL("/account");
  await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
});

test("the phone header is one row", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("searchbox")).toBeVisible();
  expect((await header.boundingBox()).height).toBeLessThanOrEqual(64);
});

for (const width of [320, 767]) {
  test(`mobile footer clears the fixed navigation and a toast opens at the top at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/design-system-preview");
    const nav = mobileNav(page);
    await expect(nav).toHaveCSS("position", "fixed");
    const footer = page.getByRole("contentinfo");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect
      .poll(async () => {
        const [f, n] = await Promise.all([footer.boundingBox(), nav.boundingBox()]);
        return Boolean(f && n && f.y + f.height <= n.y + 1);
      })
      .toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page
      .getByRole("region", { name: "Mẫu phản hồi giao diện" })
      .getByRole("button", { name: "Hiện thông báo" })
      .click();
    const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Thông báo mẫu." });
    await expect(toast).toBeVisible();
    await expect
      .poll(async () => {
        const box = await toast.boundingBox();
        return box && [Math.round(width - box.x - box.width), Math.round(box.y)];
      })
      .toEqual(width < 601 ? [12, 12] : [16, 12]);
  });
}

test("quick links stay beside the content and lead back to the top", async ({ page }) => {
  const links = page.getByRole("navigation", { name: "Truy cập nhanh" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(links).toHaveCount(0);

  await page.setViewportSize({ width: 1536, height: 730 });
  await expect(links.getByRole("link")).toHaveText(["Giỏ hàng"]);
  const [box, content] = await Promise.all([
    links.boundingBox(),
    page.getByRole("region", { name: "Trao hoa, gửi yêu thương" }).boundingBox(),
  ]);
  expect(box.x).toBeGreaterThan(content.x + content.width);
  const chat = await page.getByRole("button", { name: "Nhắn tiệm" }).boundingBox();
  expect(chat.x).toBeGreaterThan(content.x + content.width);
  const zalo = page.getByRole("link", { name: /^Nhắn Zalo/ });
  const facebook = page.getByRole("link", { name: /^Facebook của tiệm/ });
  await expect(zalo).toHaveAttribute("href", "https://zalo.me/0522551166");
  await expect(facebook).toHaveAttribute("href", "https://www.facebook.com/my.hong.8383");
  await expect(facebook).toHaveAttribute("target", "_blank");
  // From top to bottom, in one column and as large as the chat button.
  const column = [box, await zalo.boundingBox(), await facebook.boundingBox(), chat];
  for (const [index, below] of column.slice(1).entries()) {
    expect(column[index].y + column[index].height).toBeLessThan(below.y);
    expect([below.x, below.width, below.height]).toEqual([chat.x, chat.width, chat.height]);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await links.getByRole("button", { name: "Lên đầu trang" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(links.getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("main")).toBeFocused();

  // The side banners of the home page leave the corner free, also in a lower window.
  await page.setViewportSize({ width: 1920, height: 680 });
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect(links.getByRole("button")).toBeVisible();
  const [low, banner] = await Promise.all([
    links.boundingBox(),
    page.getByRole("link", { name: /^Miễn phí giao/ }).boundingBox(),
  ]);
  expect(banner.y + banner.height).toBeLessThan(low.y);
  await page.setViewportSize({ width: 1920, height: 600 });
  await expect(page.getByRole("link", { name: /^Miễn phí giao/ })).toBeHidden();
  await links.getByRole("link", { name: "Giỏ hàng" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fcart/);
});

test("notices open in the top right corner below the header", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 730 });
  await page.goto("/design-system-preview");
  await page
    .getByRole("region", { name: "Mẫu phản hồi giao diện" })
    .getByRole("button", { name: "Hiện thông báo" })
    .click();
  const toast = page.locator("[data-sonner-toast]").filter({ hasText: "Thông báo mẫu." });
  await expect(toast).toBeVisible();
  const header = await page.getByRole("banner").boundingBox();
  await expect
    .poll(async () => {
      const box = await toast.boundingBox();
      return box.x + box.width === 1520 && box.y > header.height && box.y < header.height + 24;
    })
    .toBe(true);
});

test("auth and global not-found routes do not inherit storefront footer or mobile bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  for (const path of ["/login", "/register", "/test-not-found"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    await expect(mobileNav(page)).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() =>
          getComputedStyle(document.documentElement)
            .getPropertyValue("--storefront-nav-clearance")
            .trim(),
        ),
      )
      .toMatch(/^0(?:px)?$/);
  }
});

test("the Zalo and Facebook buttons stay above the bars of a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const zalo = page.getByRole("link", { name: /^Nhắn Zalo/ });
  const facebook = page.getByRole("link", { name: /^Facebook của tiệm/ });
  const bar = page.getByRole("navigation", { name: "Điều hướng di động" });
  const [button, navigation] = await Promise.all([facebook.boundingBox(), bar.boundingBox()]);
  expect(button.y + button.height).toBeLessThan(navigation.y);
  await bar.getByRole("button", { name: "Nhắn tiệm" }).click();
  await expect(zalo).toBeHidden();
  await expect(facebook).toBeHidden();
});
