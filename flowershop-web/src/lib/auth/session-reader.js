import { Buffer } from "node:buffer";
import { SESSION_COOKIE_NAMES } from "./session-cookie";

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const COMPACT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

// Never infer the public scheme from forwarded headers or the incoming Origin.
export function sessionCookieName(request, configuredOrigin) {
  try {
    const url = new URL(request.url);
    const host = request.headers.get("host") ?? url.host;
    const origin = configuredOrigin ?? `${url.protocol}//${host}`;
    const target = new URL(origin);
    if (origin !== target.origin) return null;
    if (
      configuredOrigin === undefined &&
      (!LOOPBACK.has(target.hostname) || target.host !== host)
    ) {
      return null;
    }
    if (target.protocol === "https:") return SESSION_COOKIE_NAMES.secure;
    if (target.protocol === "http:" && LOOPBACK.has(target.hostname)) {
      return SESSION_COOKIE_NAMES.loopback;
    }
  } catch {
    return null;
  }
  return null;
}

// Reject ambiguous duplicate cookies rather than picking an arbitrary value.
export function readSessionCookie(header, name) {
  if (!name || typeof header !== "string") return null;
  const matches = header
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${name}=`));
  return matches.length === 1 ? matches[0].slice(name.length + 1) : null;
}

function decodeJson(segment) {
  const bytes = Buffer.from(segment, "base64url");
  if (bytes.toString("base64url") !== segment) throw new Error("Invalid token encoding");
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

// Untrusted routing hints only. The ASP.NET API MUST validate every token.
export function readSessionHints(token, now = Date.now()) {
  if (typeof token !== "string" || token.length > 3500 || !COMPACT.test(token)) return null;
  try {
    const [header, payload, signature] = token.split(".");
    if (decodeJson(header)?.alg !== "HS256") return null;
    const signatureBytes = Buffer.from(signature, "base64url");
    if (signatureBytes.length !== 32 || signatureBytes.toString("base64url") !== signature)
      return null;
    const { sub, role, exp } = decodeJson(payload);
    if (typeof sub !== "string" || !GUID.test(sub) || sub === EMPTY_GUID) return null;
    if (role !== "Customer" && role !== "Admin") return null;
    if (!Number.isSafeInteger(exp) || exp * 1000 <= now || exp * 1000 > now + 930_000) return null;
    return { userId: sub.toLowerCase(), role, expiresAtUtc: new Date(exp * 1000).toISOString() };
  } catch {
    return null;
  }
}
