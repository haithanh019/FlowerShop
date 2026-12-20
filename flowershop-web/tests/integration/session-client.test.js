// @vitest-environment node
import { expect, it, vi } from "vitest";
import { requestSession } from "@/features/auth/session-client";

const accountId = "10000000-0000-4000-8000-000000000001";

it("fetches only the same-origin session route and returns guest", async () => {
  const fetchImpl = vi.fn(async () => Response.json({ authenticated: false }));
  expect(await requestSession({}, { fetchImpl })).toEqual({ authenticated: false });
  const [url, init] = fetchImpl.mock.calls[0];
  expect(url).toBe("/api/auth/session");
  expect(init.credentials).toBe("same-origin");
  expect(init.cache).toBe("no-store");
});
it("returns only a verified public session projection", async () => {
  const data = {
    authenticated: true,
    accountId,
    role: "Customer",
    expiresAtUtc: "2026-12-07T00:15:00.000Z",
  };
  expect(await requestSession({}, { fetchImpl: async () => Response.json(data) })).toEqual(data);
});
it("rejects leaked token fields, invalid roles and invalid timestamps", async () => {
  const valid = {
    authenticated: true,
    accountId,
    role: "Admin",
    expiresAtUtc: "2026-12-07T00:15:00.000Z",
  };
  for (const data of [
    { ...valid, accessToken: "private" },
    { ...valid, role: "Unknown" },
    { ...valid, accountId: "1" },
    { ...valid, expiresAtUtc: "invalid" },
  ]) {
    await expect(
      requestSession({}, { fetchImpl: async () => Response.json(data) }),
    ).rejects.toMatchObject({ code: "INVALID_JSON_RESPONSE" });
  }
});
it("preserves safe failure status and does not retry", async () => {
  const fetchImpl = vi.fn(async () =>
    Response.json({ status: 503, code: "BFF_UNAVAILABLE", detail: "private" }, { status: 503 }),
  );
  await expect(requestSession({}, { fetchImpl })).rejects.toMatchObject({
    status: 503,
    code: "BFF_UNAVAILABLE",
  });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});
