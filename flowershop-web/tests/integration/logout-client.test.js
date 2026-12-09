// @vitest-environment node
import { expect, it, vi } from "vitest";
import { requestLogout } from "@/features/auth/logout-client";

it("uses a no-store same-origin POST and accepts only a 204 response", async () => {
  const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }));
  await expect(requestLogout({}, { fetchImpl })).resolves.toBeUndefined();
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  const [url, init] = fetchImpl.mock.calls[0];
  expect(url).toBe("/api/auth/logout");
  expect(init).toMatchObject({
    method: "POST",
    body: "{}",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
  });
});
it("rejects unexpected success responses", async () => {
  const fetchImpl = vi.fn(async () => Response.json({ loggedOut: true }));
  await expect(requestLogout({}, { fetchImpl })).rejects.toMatchObject({
    code: "INVALID_JSON_RESPONSE",
  });
});
it("normalizes denied requests and does not retry a network failure", async () => {
  const fetchImpl = vi.fn(async () =>
    Response.json({ code: "AUTH_ORIGIN_REJECTED" }, { status: 403 }),
  );
  await expect(requestLogout({}, { fetchImpl })).rejects.toMatchObject({
    status: 403,
    code: "AUTH_ORIGIN_REJECTED",
  });
  fetchImpl.mockReset();
  fetchImpl.mockRejectedValue(new Error("private"));
  await expect(requestLogout({}, { fetchImpl })).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});
