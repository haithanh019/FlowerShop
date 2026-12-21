// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { handleChatEvents } from "@/lib/api/chat-events-bff";
import { fixtureToken } from "../fixtures/auth-fixture.mjs";

const origin = "http://127.0.0.1:3100";
const backend = "https://127.0.0.1:3101";

afterEach(() => {
  vi.unstubAllGlobals();
});

function open({ token = fixtureToken("Customer"), headers, answer } = {}) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => (answer ? answer() : new Response("data: changed\n\n"))),
  );
  const request = new Request(`${origin}/api/chat-events`, {
    headers: { ...(token && { Cookie: `flowershop-session-dev=${token}` }), ...headers },
  });
  return handleChatEvents(request, backend, origin);
}

it.each([
  ["Customer", "/api/chat/events"],
  ["Admin", "/api/admin/chat/events"],
])("opens the stream of the %s without buffering", async (role, path) => {
  const token = fixtureToken(role);
  const response = await open({ token });
  expect(response.headers.get("content-type")).toBe("text/event-stream");
  expect(response.headers.get("cache-control")).toBe("no-store, no-transform");
  expect(await response.text()).toBe("data: changed\n\n");
  const [url, init] = fetch.mock.calls[0];
  expect(String(url)).toBe(`${backend}${path}`);
  expect(init.headers.Authorization).toBe(`Bearer ${token}`);
});

it("refuses foreign pages and missing sessions without calling the Backend", async () => {
  expect((await open({ headers: { Origin: "https://evil.example" } })).status).toBe(403);
  expect((await open({ headers: { "Sec-Fetch-Site": "cross-site" } })).status).toBe(403);
  expect((await open({ token: null })).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  [401, "SESSION_REQUIRED", () => new Response(null, { status: 401 })],
  [502, "BACKEND_UNAVAILABLE", () => new Response("secret", { status: 500 })],
  [502, "NETWORK_ERROR", () => Promise.reject(new TypeError("refused"))],
])("answers %i %s for a failed stream", async (status, code, answer) => {
  const response = await open({ answer });
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ status, code });
});
