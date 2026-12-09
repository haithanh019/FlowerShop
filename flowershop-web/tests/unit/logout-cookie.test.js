// @vitest-environment node
import { expect, it } from "vitest";
import { expireSessionCookie } from "@/lib/auth/session-cookie";

it("expires the same secure host-only cookie with its original scope", () => {
  expect(expireSessionCookie("https://shop.example")).toBe(
    "__Host-flowershop-session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure",
  );
});
it("expires only the loopback development cookie over HTTP", () => {
  expect(expireSessionCookie("http://127.0.0.1:3100")).toBe(
    "flowershop-session-dev=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  );
});
it("rejects noncanonical or insecure non-loopback origins", () => {
  for (const origin of [
    "http://shop.example",
    "https://shop.example/",
    "https://shop.example/path",
    "invalid",
  ]) {
    expect(() => expireSessionCookie(origin)).toThrow();
  }
});
