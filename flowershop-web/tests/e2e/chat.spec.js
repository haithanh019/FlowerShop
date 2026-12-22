import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

const narrow = { width: 320, height: 700 };
const width = (page) => page.evaluate(() => document.documentElement.scrollWidth);

async function send(page, text) {
  await page.getByLabel("Nội dung tin nhắn").fill(text);
  await page.getByLabel("Nội dung tin nhắn").press("Enter");
  await expect(page.getByRole("log").getByText(text)).toBeVisible();
  await expect(page.getByLabel("Nội dung tin nhắn")).toHaveValue("");
}

test("messages and popups reach the other side while both are online", async ({ browser }) => {
  const [customerContext, adminContext] = await Promise.all([
    browser.newContext(),
    browser.newContext(),
  ]);
  await setTestSession(customerContext, "Customer");
  await setTestSession(adminContext, "Admin");
  const customer = await customerContext.newPage();
  const admin = await adminContext.newPage();
  await admin.goto("/admin/orders");
  await customer.goto("/products");
  await customer.getByRole("button", { name: "Nhắn tiệm" }).click();
  await expect(customer.getByLabel("Nội dung tin nhắn")).toBeFocused();
  await expect(customer.getByText("Hãy gửi câu hỏi đầu tiên cho cửa hàng.")).toBeVisible();

  // The shop works on another page and gets one popup that counts.
  await send(customer, "Shop còn hoa hồng không?");
  await expect(admin.getByText("Bạn có 1 tin nhắn mới")).toBeVisible();
  await send(customer, "Mình cần giao chiều nay.");
  await expect(admin.getByText("Bạn có 2 tin nhắn mới")).toBeVisible();
  await expect(admin.getByText("Bạn có 1 tin nhắn mới")).toHaveCount(0);
  await expect(admin.getByText("Khách Thử Nghiệm: Mình cần giao chiều nay.")).toBeVisible();
  await admin.getByRole("button", { name: "Xem" }).click();
  await expect(admin.getByRole("dialog", { name: "Khách Thử Nghiệm" })).toBeVisible();
  await expect(admin).toHaveURL("/admin/orders");
  await expect(admin.getByRole("log").getByText("Shop còn hoa hồng không?")).toBeVisible();
  await expect(admin.getByText(/^Bạn có \d+ tin nhắn mới/)).toHaveCount(0);

  // The chat stays open on the next page. Closed, the customer still hears from the shop.
  await customer.getByRole("navigation").getByRole("link", { name: "Danh mục" }).first().click();
  await expect(customer).toHaveURL("/categories");
  await customer.getByRole("button", { name: "Đóng tin nhắn" }).click();
  await expect(customer.getByRole("dialog")).toHaveCount(0);
  await send(admin, "Dạ còn ạ, shop giao trước 17 giờ.");
  await expect(customer.getByText("Bạn có 1 tin nhắn mới từ cửa hàng")).toBeVisible();
  await expect(customer.getByRole("button", { name: /^Nhắn tiệm.*1 tin mới$/ })).toBeVisible();
  await customer.getByRole("button", { name: "Xem" }).click();
  await expect(customer.getByRole("dialog", { name: "Nhắn tiệm" })).toBeVisible();
  await expect(customer).toHaveURL("/categories");

  // No popup for the open conversation: the message is on screen.
  await send(admin, "Bạn gửi shop địa chỉ nhé.");
  await expect(customer.getByRole("log").getByText("Bạn gửi shop địa chỉ nhé.")).toBeVisible();
  await expect(customer.getByText(/^Bạn có \d+ tin nhắn mới/)).toHaveCount(0);

  for (const page of [customer, admin]) {
    await page.setViewportSize(narrow);
    expect(await width(page)).toBeLessThanOrEqual(narrow.width);
  }
  // The shop can also use the page; it has no second chat in the corner.
  await admin.getByRole("link", { name: "Mở trang Tin nhắn" }).click();
  await expect(admin).toHaveURL(/\/admin\/messages\/10000000-/);
  await expect(admin.getByRole("log").getByText("Shop còn hoa hồng không?")).toBeVisible();
  await expect(admin.getByRole("dialog")).toHaveCount(0);
  await expect(admin.getByRole("button", { name: /^Tin nhắn/ })).toHaveCount(0);
  await admin.goto("/admin/messages");
  await expect(admin.getByRole("link", { name: "Khách Thử Nghiệm" })).toBeVisible();
  expect(await width(admin)).toBeLessThanOrEqual(narrow.width);
  await Promise.all([customerContext.close(), adminContext.close()]);
});

test("the event stream needs a session and the same origin", async ({ request }) => {
  expect((await request.get("/api/chat-events")).status()).toBe(401);
  const foreign = await request.get("/api/chat-events", {
    headers: { Origin: "https://evil.example" },
  });
  expect(foreign.status()).toBe(403);
});

test("a guest finds the chat on the shop pages and not beside the sign-in form", async ({
  page,
}) => {
  const button = page.getByRole("button", { name: "Nhắn tiệm" });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/products");
  await expect(button).toBeVisible();
  await button.click();
  // From the tablet width the button is in the corner, before that in the bar at the bottom.
  for (const size of [
    { width: 390, height: 800 },
    { width: 800, height: 900 },
    { width: 1366, height: 700 },
    { width: 1920, height: 1000 },
  ]) {
    await page.setViewportSize(size);
    await expect(async () => {
      const [panel, header] = await Promise.all([
        page.getByRole("dialog").boundingBox(),
        page.getByRole("banner").boundingBox(),
      ]);
      const box = await button.boundingBox();
      expect(panel.y).toBeGreaterThanOrEqual(size.width < 768 ? 0 : header.height);
      // The button stays in reach below the open chat.
      expect(panel.y + panel.height).toBeLessThanOrEqual(box.y);
      expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    }).toPass({ timeout: 5000 });
  }
  await page.setViewportSize({ width: 390, height: 800 });
  const nav = page.getByRole("navigation", { name: "Điều hướng di động" });
  await expect(async () => {
    const [panel, bar] = await Promise.all([
      page.getByRole("dialog").boundingBox(),
      nav.boundingBox(),
    ]);
    expect(panel.y + panel.height).toBeLessThanOrEqual(bar.y);
  }).toPass({ timeout: 5000 });
  await button.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button.click();
  await page.getByRole("dialog").getByRole("link", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL("/login?next=%2Fproducts");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(button).toHaveCount(0);
});
