import { expect, test } from "@playwright/test";
const email = (page) => page.getByLabel(/^Email\s*\*?$/);
const password = (page) => page.getByLabel(/^Mật khẩu\s*\*?$/);
const submit = (page) => page.getByRole("button", { name: "Đăng nhập", exact: true });
async function fill(page) {
  await email(page).fill("TEST@EXAMPLE.COM");
  await password(page).fill(" Pass1234 ");
}

test("login validates locally and fits mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  let requests = 0;
  await page.route("**/api/auth/login", (route) => {
    requests++;
    return route.abort();
  });
  await page.goto("/login");
  await submit(page).click();
  await expect(email(page)).toHaveAttribute("aria-invalid", "true");
  await expect(password(page)).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "Hiện mật khẩu" }).click();
  await expect(password(page)).toHaveAttribute("type", "text");
  expect(requests).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("login success uses a mocked HttpOnly cookie without returning credentials", async ({
  page,
  context,
}) => {
  await page.route("**/api/auth/login", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      email: "test@example.com",
      password: " Pass1234 ",
    });
    await route.fulfill({
      status: 200,
      headers: {
        "Set-Cookie":
          "flowershop-session-dev=header.payload.signature; Path=/; HttpOnly; SameSite=Lax; Max-Age=900",
        "Cache-Control": "no-store",
      },
      json: { authenticated: true },
    });
  });
  await page.goto("/login");
  await fill(page);
  await submit(page).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText("Đăng nhập thành công.");
  await expect(password(page)).toHaveCount(0);
  const cookie = (await context.cookies()).find((item) => item.name === "flowershop-session-dev");
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  expect(await page.evaluate(() => document.cookie.includes("flowershop-session-dev="))).toBe(
    false,
  );
  expect(
    await page.evaluate(() =>
      [localStorage, sessionStorage].some((storage) =>
        Object.values(storage).some((value) => value.includes("header.payload.signature")),
      ),
    ),
  ).toBe(false);
  await page.getByRole("link", { name: "Về trang chủ" }).click();
  await expect(page).toHaveURL("/");
});

test("invalid credentials are rendered without leaking raw error details", async ({ page }) => {
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({
      status: 401,
      json: { status: 401, code: "INVALID_CREDENTIALS", detail: "private" },
    }),
  );
  await page.goto("/login");
  await fill(page);
  await submit(page).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Email hoặc mật khẩu không chính xác.",
  );
  await expect(page.getByText("private", { exact: true })).toHaveCount(0);
  await expect(submit(page)).toBeEnabled();
});

test("real login BFF rejects unsafe requests before contacting backend", async ({
  request,
  baseURL,
}) => {
  const foreign = await request.post("/api/auth/login", {
    headers: { Origin: "https://evil.example" },
    data: {},
  });
  expect(foreign.status()).toBe(403);
  const invalid = await request.post("/api/auth/login", {
    headers: { Origin: new URL(baseURL).origin },
    data: {},
  });
  expect(invalid.status()).toBe(400);
  expect(await invalid.json()).toMatchObject({ status: 400, code: "VALIDATION_FAILED" });
  expect(invalid.headers()["cache-control"]).toBe("no-store");
  expect(invalid.headers()["set-cookie"]).toBeUndefined();
});
