// @vitest-environment node
import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";
import { readSessionCookie, readSessionHints, sessionCookieName } from "@/lib/auth/session-reader";

const now = Date.parse("2026-12-07T00:00:00Z");
const sub = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
function token(claims = {}, header = { alg: "HS256" }) {
  return `${encode(header)}.${encode({ sub, role: "Customer", exp: now / 1000 + 900, ...claims })}.${Buffer.alloc(32).toString("base64url")}`;
}

describe("session cookie reader and untrusted JWT hints", () => {
  it("selects only the scheme-appropriate cookie name", () => {
    const local = new Request("http://127.0.0.1:3100/api/auth/session");
    expect(sessionCookieName(local)).toBe("flowershop-session-dev");
    expect(sessionCookieName(local, "https://shop.example")).toBe("__Host-flowershop-session");
    expect(sessionCookieName(new Request("https://localhost/api/auth/session"))).toBe(
      "__Host-flowershop-session",
    );
  });
  it("fails closed for missing deployment origin and invalid configured origins", () => {
    const request = new Request("http://internal.example/api/auth/session", {
      headers: { "X-Forwarded-Host": "localhost", "X-Forwarded-Proto": "https" },
    });
    expect(sessionCookieName(request)).toBeNull();
    for (const origin of [
      "",
      "https://shop.example/",
      "http://shop.example",
      "https://shop.example/path",
    ]) {
      expect(sessionCookieName(request, origin)).toBeNull();
    }
  });
  it("reads the selected cookie and never falls back to another name", () => {
    const header = "x=abc; flowershop-session-dev=dev; __Host-flowershop-session=secure";
    expect(readSessionCookie(header, "__Host-flowershop-session")).toBe("secure");
    expect(readSessionCookie("flowershop-session-dev=dev", "__Host-flowershop-session")).toBeNull();
  });
  it("rejects missing and duplicate cookies", () => {
    expect(readSessionCookie(null, "session")).toBeNull();
    expect(readSessionCookie("session=a; session=b", "session")).toBeNull();
  });
  it("reads customer and admin hints without asserting authentication", () => {
    expect(readSessionHints(token(), now)).toEqual({
      userId: sub,
      role: "Customer",
      expiresAtUtc: "2026-12-07T00:15:00.000Z",
    });
    expect(readSessionHints(token({ role: "Admin" }), now)?.role).toBe("Admin");
  });
  it("rejects expired, missing and excessive expiry claims", () => {
    for (const exp of [undefined, 0, now / 1000, now / 1000 + 931, "123", 1.5]) {
      expect(readSessionHints(token({ exp }), now)).toBeNull();
    }
  });
  it("rejects unsupported roles, empty GUIDs and malformed subjects", () => {
    for (const role of ["admin", "Unknown", ["Admin"], null])
      expect(readSessionHints(token({ role }), now)).toBeNull();
    for (const invalid of ["", "bad", "00000000-0000-0000-0000-000000000000"])
      expect(readSessionHints(token({ sub: invalid }), now)).toBeNull();
  });
  it("rejects malformed, oversized and non-HS256 tokens", () => {
    for (const invalid of [
      "header.payload.signature",
      "a.b.c",
      `${"a".repeat(3500)}.b.c`,
      token({}, { alg: "none" }),
      token({}, { alg: "RS256" }),
    ]) {
      expect(readSessionHints(invalid, now)).toBeNull();
    }
  });
});
