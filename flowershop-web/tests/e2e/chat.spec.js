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
  await customer.goto("/messages");
  await expect(customer.getByText("Hãy gửi câu hỏi đầu tiên cho cửa hàng.")).toBeVisible();

  // The shop works on another page and gets one popup that counts.
  await send(customer, "Shop còn hoa hồng không?");
  await expect(admin.getByText("Bạn có 1 tin nhắn mới")).toBeVisible();
  await send(customer, "Mình cần giao chiều nay.");
  await expect(admin.getByText("Bạn có 2 tin nhắn mới")).toBeVisible();
  await expect(admin.getByText("Bạn có 1 tin nhắn mới")).toHaveCount(0);
  await expect(admin.getByText("Khách Thử Nghiệm: Mình cần giao chiều nay.")).toBeVisible();
  await admin.getByRole("button", { name: "Xem" }).click();
  await expect(admin).toHaveURL(/\/admin\/messages\/10000000-/);
  await expect(admin.getByRole("log").getByText("Shop còn hoa hồng không?")).toBeVisible();
  await expect(admin.getByText(/^Bạn có \d+ tin nhắn mới/)).toHaveCount(0);

  // The customer has moved on to the products and still hears from the shop.
  await customer.goto("/products");
  await send(admin, "Dạ còn ạ, shop giao trước 17 giờ.");
  await expect(customer.getByText("Bạn có 1 tin nhắn mới từ cửa hàng")).toBeVisible();
  await expect(
    customer.getByRole("banner").getByRole("link", { name: /^Nhắn tin/ }),
  ).toHaveAccessibleName(/1 tin mới/);
  await customer.getByRole("button", { name: "Xem" }).click();
  await expect(customer).toHaveURL("/messages");

  // No popup for the open conversation: the message is on screen.
  await send(admin, "Bạn gửi shop địa chỉ nhé.");
  await expect(customer.getByRole("log").getByText("Bạn gửi shop địa chỉ nhé.")).toBeVisible();
  await expect(customer.getByText(/^Bạn có \d+ tin nhắn mới/)).toHaveCount(0);

  for (const page of [customer, admin]) {
    await page.setViewportSize(narrow);
    expect(await width(page)).toBeLessThanOrEqual(narrow.width);
  }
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
