// @vitest-environment node
import { expect, it, vi } from "vitest";
import { requestLogin } from "@/features/auth/login-client";
const input = { email: "test@example.com", password: " pass " };

it("uses same-origin credentials and returns only a boolean", async () => {
  const fetchImpl = vi.fn(async () => Response.json({ authenticated: true }));
  await expect(requestLogin(input, {}, { fetchImpl })).resolves.toBe(true);
  const [url, init] = fetchImpl.mock.calls[0];
  expect(url).toBe("/api/auth/login");
  expect(init.credentials).toBe("same-origin");
  expect(init.cache).toBe("no-store");
  expect(init.redirect).toBe("error");
  expect(JSON.parse(init.body)).toEqual(input);
});
it("rejects a response that includes an unexpected token", async () => {
  const fetchImpl = vi.fn(async () =>
    Response.json({ authenticated: true, accessToken: "secret" }),
  );
  await expect(requestLogin(input, {}, { fetchImpl })).rejects.toMatchObject({
    code: "INVALID_JSON_RESPONSE",
  });
});
it("maps invalid credentials", async () => {
  const fetchImpl = vi.fn(async () =>
    Response.json({ code: "INVALID_CREDENTIALS" }, { status: 401 }),
  );
  await expect(requestLogin(input, {}, { fetchImpl })).rejects.toMatchObject({
    status: 401,
    code: "INVALID_CREDENTIALS",
  });
});
it("normalizes network errors without retry", async () => {
  const fetchImpl = vi.fn(async () => {
    throw new Error("private");
  });
  await expect(requestLogin(input, {}, { fetchImpl })).rejects.toMatchObject({
    code: "NETWORK_ERROR",
  });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});
