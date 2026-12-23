// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import { TransportError } from "@/lib/api/fetch-json";
import { handlePrivateBff } from "@/lib/api/private-bff";
import { ACCOUNT_HEADER } from "@/lib/api/request-path";
import { fixtureToken } from "../fixtures/auth-fixture.mjs";

const origin = "http://127.0.0.1:3100";
const customerId = "10000000-0000-4000-8000-000000000001";
const adminId = "10000000-0000-4000-8000-000000000002";
const backendRequest = vi.fn();
const getClient = vi.fn(() => ({ request: backendRequest }));

beforeEach(() => {
  backendRequest.mockReset();
  backendRequest.mockResolvedValue({ status: 200, data: { saved: true }, retryAfter: null });
  getClient.mockClear();
});

function send(key, { method = "GET", headers, token = fixtureToken("Customer"), body } = {}) {
  const request = new Request(`${origin}/api/private/${key}`, {
    method,
    headers: {
      [ACCOUNT_HEADER]: customerId,
      ...(token && { Cookie: `flowershop-session-dev=${token}` }),
      ...(method !== "GET" && { Origin: origin, "Content-Type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return handlePrivateBff(request, key.split("?")[0].split("/"), getClient);
}
const put = (options) =>
  send("profile.update", {
    method: "PUT",
    body: { fullName: "Thành", phoneNumber: null },
    ...options,
  });

async function expectRejected(response, status, code) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ status, code });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("vary")).toBe("Cookie");
  expect(getClient).not.toHaveBeenCalled();
}

it("forwards the cookie token and body, and returns an uncached response", async () => {
  const token = fixtureToken("Customer");
  const response = await put({ token });
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ saved: true });
  expect(backendRequest).toHaveBeenCalledExactlyOnceWith(
    "profile.update",
    expect.objectContaining({
      accessToken: token,
      body: { fullName: "Thành", phoneNumber: null },
    }),
  );
});

it("exposes only the enabled private endpoints", async () => {
  const enabled = [
    "profile.get",
    "profile.update",
    "profile.resendVerification",
    "addresses.list",
    "addresses.create",
    "addresses.update",
    "addresses.remove",
    "addresses.setDefault",
    "cart.get",
    "cart.addItem",
    "cart.updateItem",
    "cart.removeItem",
    "vouchers.available",
    "orders.quote",
    "orders.checkout",
    "orders.list",
    "orders.detail",
    "orders.cancel",
    "orders.openPayment",
    "orders.refreshPayment",
    "reviews.mine",
    "reviews.eligibleItems",
    "reviews.create",
    "reviews.update",
    "reviews.remove",
    "notifications.list",
    "notifications.unreadCount",
    "notifications.markRead",
    "notifications.markAllRead",
    "chat.messages",
    "chat.send",
    "chat.markRead",
    "chat.unread",
    "adminChat.conversations",
    "adminChat.messages",
    "adminChat.send",
    "adminChat.markRead",
    "adminChat.unread",
    "adminOrders.list",
    "adminOrders.revenue",
    "adminOrders.detail",
    "adminOrders.updateStatus",
    "adminOrders.confirmCod",
    "adminOrders.confirmRefund",
    "adminOrders.cancel",
    "adminVouchers.list",
    "adminVouchers.detail",
    "adminVouchers.create",
    "adminVouchers.update",
    "adminVouchers.updateStatus",
    "adminReviews.list",
    "adminReviews.updateStatus",
    "adminProducts.list",
    "adminProducts.detail",
    "adminProducts.create",
    "adminProducts.update",
    "adminProducts.increaseStock",
    "adminProducts.decreaseStock",
    "adminProducts.images",
    "adminProducts.uploadImage",
    "adminProducts.setPrimaryImage",
    "adminProducts.reorderImages",
    "adminProducts.removeImage",
    "adminCategories.create",
    "adminCategories.update",
    "adminCategories.remove",
  ];
  for (const key of Object.keys(API_ENDPOINTS).filter((name) => !enabled.includes(name))) {
    await expectRejected(await send(key), 404, "ENDPOINT_NOT_AVAILABLE");
  }
});

it("rejects foreign origins and wrong methods before reading the session", async () => {
  for (const headers of [
    { Origin: "https://evil.example" },
    { Origin: "null" },
    { "Sec-Fetch-Site": "same-site" },
  ]) {
    await expectRejected(await put({ headers }), 403, "AUTH_ORIGIN_REJECTED");
    await expectRejected(await send("profile.get", { headers }), 403, "AUTH_ORIGIN_REJECTED");
  }
  await expectRejected(await put({ method: "POST" }), 405, "METHOD_NOT_ALLOWED");
  await expectRejected(await send("profile.get?userId=1"), 400, "INVALID_API_REQUEST");
});

it("requires a live customer session that matches the account of the page", async () => {
  for (const token of [null, "a.b.c", fixtureToken("Customer", { expired: true })]) {
    await expectRejected(await send("profile.get", { token }), 401, "SESSION_REQUIRED");
  }
  const token = fixtureToken("Admin");
  await expectRejected(await put({ token }), 409, "ACCOUNT_CHANGED");
  await expectRejected(
    await put({ token, headers: { [ACCOUNT_HEADER]: adminId } }),
    403,
    "ACCESS_DENIED",
  );
});

it("rejects bodies that are not a JSON object", async () => {
  for (const body of [[], null, "text"]) {
    await expectRejected(await put({ body }), 400, "INVALID_API_REQUEST");
  }
});

it("reduces Backend failures to safe codes and field names", async () => {
  const cases = [
    [
      { status: 401, data: {} },
      { status: 401, code: "SESSION_REQUIRED" },
    ],
    [
      { status: 400, data: { errors: { PhoneNumber: ["PHONE_NUMBER_INVALID"], Secret: ["x"] } } },
      { status: 400, code: "VALIDATION_FAILED", fields: ["phoneNumber"] },
    ],
    [
      { status: 500, data: { detail: "SqlException" } },
      { status: 502, code: "BACKEND_UNAVAILABLE" },
    ],
  ];
  for (const [result, expected] of cases) {
    backendRequest.mockResolvedValueOnce({ retryAfter: null, ...result });
    const response = await put();
    expect(response.status).toBe(expected.status);
    expect(await response.json()).toEqual(expected);
  }
  backendRequest.mockRejectedValueOnce(new TransportError("REQUEST_TIMEOUT"));
  expect((await put()).status).toBe(504);
});

function imageForm(name = "file") {
  const form = new FormData();
  form.set(name, new File(["hoa"], "hoa.png", { type: "image/png" }));
  form.set("note", "never forwarded");
  return form;
}

function upload(body, headers) {
  const request = new Request(`${origin}/api/private/adminProducts.uploadImage/${customerId}`, {
    method: "POST",
    headers: {
      [ACCOUNT_HEADER]: adminId,
      Cookie: `flowershop-session-dev=${fixtureToken("Admin")}`,
      Origin: origin,
      ...headers,
    },
    body,
  });
  return handlePrivateBff(request, ["adminProducts.uploadImage", customerId], getClient);
}

it("forwards only the file of an upload and allows more time", async () => {
  backendRequest.mockResolvedValue({ status: 201, data: {}, retryAfter: null });
  expect((await upload(imageForm())).status).toBe(201);
  const { body } = backendRequest.mock.calls[0][1];
  expect([...body.keys()]).toEqual(["file"]);
  expect(await body.get("file").text()).toBe("hoa");
  expect(body.get("file").type).toBe("image/png");
  expect(getClient).toHaveBeenCalledWith({ timeoutMs: 60000 });
});

it("rejects uploads that are too large, miss the file or are not form data", async () => {
  await expectRejected(
    await upload(new Uint8Array(6 * 1024 * 1024 + 1), { "Content-Type": "multipart/form-data" }),
    413,
    "AUTH_BODY_TOO_LARGE",
  );
  await expectRejected(await upload(imageForm("x")), 400, "INVALID_API_REQUEST");
  await expectRejected(
    await upload(imageForm(), { "Content-Type": "application/json" }),
    400,
    "INVALID_API_REQUEST",
  );
});
