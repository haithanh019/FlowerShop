import { expect, test } from "@playwright/test";

test("public BFF does not expose auth or protected routes", async ({ request }) => {
  for (const key of ["auth.login", "cart.get", "adminProducts.list"]) {
    const response = await request.get(`/api/bff/${key}`);
    expect(response.status()).toBe(404);
    expect(await response.json()).toEqual({ status: 404, code: "ENDPOINT_NOT_AVAILABLE" });
  }
});

test("public BFF rejects malformed input and mutations before contacting backend", async ({
  request,
}) => {
  expect((await request.get("/api/bff/products.detail/bad-id")).status()).toBe(400);
  expect((await request.get("/api/bff/products.list?%24expand=Images")).status()).toBe(400);
  expect((await request.post("/api/bff/products.list", { data: {} })).status()).toBe(405);
});
