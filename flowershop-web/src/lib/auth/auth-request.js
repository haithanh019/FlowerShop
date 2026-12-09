const MAX_BODY_BYTES = 8192;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

// Deployment must supply a canonical HTTPS origin. Without it, only loopback is allowed.
// Never trust forwarded host/proto or the Origin header as a target-origin source.
export function isAllowedAuthOrigin(request, configuredOrigin) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (!origin || (site && site !== "same-origin")) return false;
  try {
    if (configuredOrigin !== undefined) {
      const target = new URL(configuredOrigin);
      return (
        configuredOrigin === target.origin &&
        (target.protocol === "https:" ||
          (target.protocol === "http:" && LOOPBACK.has(target.hostname))) &&
        origin === target.origin
      );
    }
    const url = new URL(request.url);
    const host = request.headers.get("host") ?? url.host;
    const target = new URL(`${url.protocol}//${host}`);
    return (
      ["http:", "https:"].includes(target.protocol) &&
      LOOPBACK.has(target.hostname) &&
      target.host === host &&
      origin === target.origin
    );
  } catch {
    return false;
  }
}

// Limit actual bytes, not only Content-Length (which can be missing).
export async function readAuthJson(request) {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json" || new URL(request.url).search) {
    return { status: 400, code: "INVALID_API_REQUEST" };
  }
  const length = request.headers.get("content-length");
  if (length !== null && !/^\d+$/.test(length)) {
    return { status: 400, code: "INVALID_API_REQUEST" };
  }
  if (length !== null && Number(length) > MAX_BODY_BYTES) {
    return { status: 413, code: "AUTH_BODY_TOO_LARGE" };
  }
  if (!request.body) return { status: 400, code: "INVALID_API_REQUEST" };
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {});
        return { status: 413, code: "AUTH_BODY_TOO_LARGE" };
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    return { data: JSON.parse(body) };
  } catch {
    return { status: 400, code: "INVALID_API_REQUEST" };
  } finally {
    reader.releaseLock();
  }
}
