import { ApiError } from "@/lib/api/api-error";
import { parseApiDateTime } from "@/utils/date-time";

export const SESSION_COOKIE_NAMES = Object.freeze({
  secure: "__Host-flowershop-session",
  loopback: "flowershop-session-dev",
});

const MAX_SESSION_SECONDS = 900;
const MAX_TOKEN_LENGTH = 3500;
const COMPACT_JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

function invalidSession() {
  return new ApiError({ code: "INVALID_JSON_RESPONSE", kind: "transport" });
}

// Only call with an origin already accepted by isAllowedAuthOrigin.
// No JWT signing secret is needed to store the token received from the trusted backend.
export function createSessionCookie(session, origin, now = Date.now()) {
  const target = new URL(origin);
  const secure = target.protocol === "https:";
  if (
    target.origin !== origin ||
    (!secure && !(target.protocol === "http:" && LOOPBACK.has(target.hostname)))
  ) {
    throw invalidSession();
  }
  const { accessToken, expiresAtUtc, tokenType } = session ?? {};
  if (
    typeof accessToken !== "string" ||
    accessToken.length > MAX_TOKEN_LENGTH ||
    !COMPACT_JWT.test(accessToken) ||
    /\s/.test(accessToken) ||
    tokenType !== "Bearer"
  ) {
    throw invalidSession();
  }
  let expires;
  try {
    expires = parseApiDateTime(expiresAtUtc).getTime();
  } catch {
    throw invalidSession();
  }
  const maxAge = Math.min(MAX_SESSION_SECONDS, Math.floor((expires - now) / 1000));
  if (!Number.isFinite(maxAge) || maxAge <= 0) throw invalidSession();
  const name = secure ? SESSION_COOKIE_NAMES.secure : SESSION_COOKIE_NAMES.loopback;
  return `${name}=${accessToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

// Only call after the request origin has been accepted.
export function expireSessionCookie(origin) {
  const target = new URL(origin);
  const secure = target.protocol === "https:";
  if (
    target.origin !== origin ||
    (!secure && !(target.protocol === "http:" && LOOPBACK.has(target.hostname)))
  ) {
    throw invalidSession();
  }
  const name = secure ? SESSION_COOKIE_NAMES.secure : SESSION_COOKIE_NAMES.loopback;
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure ? "; Secure" : ""}`;
}
