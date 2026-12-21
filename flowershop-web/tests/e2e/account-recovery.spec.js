import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

const code = "a".repeat(43);

test("a guest resets a password with a mailed link on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.route("**/api/auth/forgot-password", (route) =>
    route.fulfill({ json: { done: true } }),
  );
  const opened = [];
  page.on("request", (request) => opened.push(request.url()));
  await page.goto("/login");
  await page.getByRole("link", { name: "Quên mật khẩu?" }).click();
  await expect(page).toHaveURL("/forgot-password");
  await page.getByLabel(/^Email/).fill("an@example.com");
  await page.getByRole("button", { name: "Gửi liên kết" }).click();
  await expect(page.getByRole("status")).toContainText("Nếu email này có tài khoản");

  await page.route("**/api/auth/reset-password", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      code,
      password: "Pass1234",
      confirmPassword: "Pass1234",
    });
    await route.fulfill({ json: { done: true } });
  });
  await page.goto("/reset-password#" + code);
  await page.getByLabel(/^Mật khẩu mới/).fill("Pass1234");
  await page.getByLabel(/^Xác nhận mật khẩu/).fill("Pass1234");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Đổi mật khẩu" }).click();
  await expect(page.getByRole("status")).toContainText("Đã đổi mật khẩu");
  expect(opened.some((url) => new URL(url).search.includes(code))).toBe(false);
  await page.getByRole("link", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL("/login");
});

test("a mailed link verifies the email only after a press", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/auth/verify-email", (route) => {
    requests++;
    return route.fulfill({ status: 409, json: { status: 409, code: "ACCOUNT_CODE_INVALID" } });
  });
  await page.goto("/verify-email#" + code);
  const verify = page.getByRole("button", { name: "Xác minh email" });
  await expect(verify).toBeEnabled();
  expect(requests).toBe(0);
  await verify.click();
  await expect(page.getByText("Liên kết đã hết hạn hoặc đã được dùng.")).toBeVisible();
});

test("the server checks these requests before the Backend", async ({ request, baseURL }) => {
  for (const action of ["forgot-password", "reset-password", "verify-email"]) {
    const path = "/api/auth/" + action;
    expect(
      (
        await request.post(path, { data: {}, headers: { Origin: "https://evil.example" } })
      ).status(),
    ).toBe(403);
    expect((await request.post(path, { data: {}, headers: { Origin: baseURL } })).status()).toBe(
      400,
    );
  }
});

test("a customer asks for the verification mail again", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await page.goto("/account");
  const resend = page.getByRole("button", { name: "Gửi lại mail xác minh" });
  await resend.click();
  await expect(page.getByText("Đã gửi mail xác minh.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Đã gửi mail" })).toBeDisabled();
});
