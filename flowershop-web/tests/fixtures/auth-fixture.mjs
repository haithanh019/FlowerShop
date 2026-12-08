import { Buffer } from "node:buffer";
import { createHmac, timingSafeEqual } from "node:crypto";

// Public, deterministic test key. Never accepted by the real ASP.NET backend.
const KEY = "flowershop-offline-e2e-fixture-only-not-a-production-key";
export const APP_ORIGIN = "http://127.0.0.1:3100";
export const BACKEND_ORIGIN = "https://127.0.0.1:3101";
const ids = {
  Customer: "10000000-0000-4000-8000-000000000001",
  Admin: "10000000-0000-4000-8000-000000000002",
};
const unavailableId = "10000000-0000-4000-8000-000000000003";
const inactiveId = "10000000-0000-4000-8000-000000000004";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const sign = (input, key = KEY) => createHmac("sha256", key).update(input).digest("base64url");

export function fixtureToken(
  role,
  { unavailable = false, inactive = false, forged = false, expired = false } = {},
) {
  const sub = unavailable ? unavailableId : inactive ? inactiveId : ids[role];
  const exp = Math.floor(Date.now() / 1000) + (expired ? -60 : 600);
  const input = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub, role, exp })}`;
  return `${input}.${sign(input, forged ? "invalid-fixture-key" : KEY)}`;
}

export function inspectFixtureToken(token, role) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return { status: 401 };
    const [header, body, signature] = parts;
    const expected = Buffer.from(sign(`${header}.${body}`));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
      return { status: 401 };
    const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (claims.exp <= Math.floor(Date.now() / 1000) || claims.sub === inactiveId)
      return { status: 401 };
    if (claims.role !== role) return { status: 403 };
    if (claims.sub === unavailableId) return { status: 503 };
    if (claims.sub !== ids[role]) return { status: 401 };
    return { status: 200, userId: claims.sub };
  } catch {
    return { status: 401 };
  }
}

export async function setTestSession(context, role, options) {
  await context.addCookies([
    {
      name: "flowershop-session-dev",
      value: fixtureToken(role, options),
      url: `${APP_ORIGIN}/`,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}
