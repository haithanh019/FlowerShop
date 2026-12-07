import { describe, expect, it } from "vitest";
import { createSessionCookie } from "@/lib/auth/session-cookie";

const now = Date.parse("2026-12-07T00:00:00Z");
const session = {
  accessToken: "header.payload.signature",
  tokenType: "Bearer",
  expiresAtUtc: "2026-12-07T00:15:00Z",
};

describe("session cookie", () => {
  it("uses a host-only secure HttpOnly cookie over HTTPS", () => {
    expect(createSessionCookie(session, "https://shop.example", now)).toBe(
      "__Host-flowershop-session=header.payload.signature; Path=/; HttpOnly; SameSite=Lax; Max-Age=900; Secure",
    );
  });
  it("uses a distinct local cookie on HTTP loopback", () => {
    expect(createSessionCookie(session, "http://localhost:3000", now)).toBe(
      "flowershop-session-dev=header.payload.signature; Path=/; HttpOnly; SameSite=Lax; Max-Age=900",
    );
  });
  it("rejects insecure non-loopback origins", () => {
    expect(() => createSessionCookie(session, "http://shop.example", now)).toThrow();
  });
  it("floors remaining lifetime and caps it at fifteen minutes", () => {
    expect(createSessionCookie(session, "https://shop.example", now + 1500)).toContain(
      "Max-Age=898",
    );
    expect(createSessionCookie(session, "https://shop.example", now - 100000)).toContain(
      "Max-Age=900",
    );
  });
  it("rejects expired or invalid expiration values", () => {
    expect(() => createSessionCookie(session, "https://shop.example", now + 900000)).toThrow();
    expect(() =>
      createSessionCookie({ ...session, expiresAtUtc: "invalid" }, "https://shop.example", now),
    ).toThrow();
  });
  it("rejects unsafe and oversized token values", () => {
    for (const accessToken of ["a.b.c; x=y", "a.b.c\n", `${"a".repeat(3500)}.b.c`]) {
      expect(() =>
        createSessionCookie({ ...session, accessToken }, "https://shop.example", now),
      ).toThrow();
    }
  });
});
