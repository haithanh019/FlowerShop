import { expect, test } from "@playwright/test";

async function fill(page) {
  await page.getByLabel(/^Họ và tên\s*\*?$/).fill("Nguyễn Văn A");
  await page.getByLabel(/^Email\s*\*?$/).fill("TEST@EXAMPLE.COM");
  await page.getByLabel(/^Mật khẩu\s*\*?$/).fill(" Pass1234 ");
  await page.getByLabel(/^Xác nhận mật khẩu\s*\*?$/).fill(" Pass1234 ");
}

test("register page validates locally and supports password visibility on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  let requests = 0;
  await page.route("**/api/auth/register", (route) => {
    requests++;
    return route.abort();
  });
  await page.goto("/register");
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page.getByLabel(/^Họ và tên\s*\*?$/)).toHaveAttribute("aria-invalid", "true");
  const password = page.getByLabel(/^Mật khẩu\s*\*?$/);
  await page.getByRole("button", { name: "Hiện mật khẩu", exact: true }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ẩn mật khẩu", exact: true }).click();
  await expect(password).toHaveAttribute("type", "password");
  expect(requests).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("registration success posts normalized data and offers login without auto-login", async ({
  page,
}) => {
  await page.route("**/api/auth/register", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      fullName: "Nguyễn Văn A",
      email: "test@example.com",
      password: " Pass1234 ",
      confirmPassword: " Pass1234 ",
    });
    await route.fulfill({ status: 201, json: { registered: true } });
  });
  await page.goto("/register");
  await fill(page);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Đăng ký thành công");
  await expect(page).toHaveURL("/register");
  await expect(page.getByLabel(/^Mật khẩu\s*\*?$/)).toHaveCount(0);
  await page.getByRole("link", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL("/login");
});

test("duplicate email is shown as a safe field error", async ({ page }) => {
  await page.route("**/api/auth/register", (route) =>
    route.fulfill({
      status: 409,
      json: { status: 409, code: "EMAIL_ALREADY_REGISTERED", raw: "private details" },
    }),
  );
  await page.goto("/register");
  await fill(page);
  await page.getByRole("button", { name: "Đăng ký", exact: true }).click();
  await expect(page.getByLabel(/^Email\s*\*?$/)).toHaveAccessibleDescription(
    "Email này đã được đăng ký.",
  );
  await expect(page.getByText("private details")).toHaveCount(0);
});

test("real BFF rejects cross-origin and invalid same-origin requests without the backend", async ({
  page,
  request,
  baseURL,
}) => {
  const foreign = await request.post("/api/auth/register", {
    headers: { Origin: "https://evil.example" },
    data: {},
  });
  expect(foreign.status()).toBe(403);
  await expect(foreign).not.toBeOK();
  const invalid = await request.post("/api/auth/register", {
    headers: { Origin: new URL(baseURL).origin },
    data: {},
  });
  expect(invalid.status()).toBe(400);
  expect(await invalid.json()).toMatchObject({ status: 400, code: "VALIDATION_FAILED" });
  expect(invalid.headers()["cache-control"]).toBe("no-store");
  expect(invalid.headers()["set-cookie"]).toBeUndefined();
  await page.goto("/register");
  await expect(page.getByRole("heading", { level: 1, name: "Đăng ký" })).toBeVisible();
});
