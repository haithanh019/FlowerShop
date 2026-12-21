import { expect, test } from "@playwright/test";
import { setTestSession } from "../fixtures/auth-fixture.mjs";

test("a customer views and updates the profile through the private BFF", async ({
  page,
  context,
}) => {
  await setTestSession(context, "Customer");
  await page.goto("/account");
  await expect(page.getByRole("main").getByText("customer@example.test")).toBeVisible();
  const name = page.getByLabel(/^Họ và tên/);
  const phone = page.getByLabel("Số điện thoại");
  const save = page.getByRole("button", { name: "Lưu thay đổi" });
  await expect(name).toHaveValue("Khách Thử Nghiệm");
  await expect(save).toBeDisabled();

  await phone.fill("abc");
  await save.click();
  await expect(page.getByText(/Số điện thoại không hợp lệ/)).toBeVisible();
  await expect(phone).toBeFocused();

  await name.fill("Trần Bình");
  await phone.fill("0912 345 678");
  const response = page.waitForResponse("**/api/private/profile.update");
  await save.click();
  expect((await response).headers()["cache-control"]).toContain("no-store");
  await expect(page.getByText("Đã lưu thông tin tài khoản.")).toBeVisible();
  await expect(name).toHaveValue("Trần Bình");
  await expect(save).toBeDisabled();
});

test("a page opened by one account cannot act for another", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await page.goto("/account");
  const name = page.getByLabel(/^Họ và tên/);
  await name.fill("Trần Bình");
  await setTestSession(context, "Admin");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page).toHaveURL("/forbidden");
});

test("the private BFF refuses guests, foreign origins and endpoints that are not enabled", async ({
  context,
}) => {
  const get = (path, headers) => context.request.get(`/api/private/${path}`, { headers });
  expect((await get("profile.get")).status()).toBe(401);
  await setTestSession(context, "Customer");
  expect((await get("profile.get", { Origin: "https://evil.example" })).status()).toBe(403);
  expect((await get("auth.login")).status()).toBe(404);
  expect((await get("profile.get")).status()).toBe(409);
});

test("the account page fits a narrow screen", async ({ page, context }) => {
  await setTestSession(context, "Customer");
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/account");
  await expect(page.getByRole("button", { name: "Đổi mật khẩu" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
