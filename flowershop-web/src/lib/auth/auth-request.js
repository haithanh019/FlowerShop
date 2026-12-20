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
async function readBody(request, mediaType, maxBytes) {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const length = request.headers.get("content-length");
  if (
    type !== mediaType ||
    new URL(request.url).search ||
    (length !== null && !/^\d+$/.test(length)) ||
    !request.body
  ) {
    return { status: 400, code: "INVALID_API_REQUEST" };
  }
  if (Number(length) > maxBytes) return { status: 413, code: "AUTH_BODY_TOO_LARGE" };
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        return { status: 413, code: "AUTH_BODY_TOO_LARGE" };
      }
      chunks.push(value);
    }
    return { blob: new Blob(chunks) };
  } catch {
    return { status: 400, code: "INVALID_API_REQUEST" };
  } finally {
    reader.releaseLock();
  }
}

export async function readAuthJson(request, maxBytes = MAX_BODY_BYTES) {
  const { blob, ...failure } = await readBody(request, "application/json", maxBytes);
  if (!blob) return failure;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await blob.arrayBuffer());
    return { data: JSON.parse(text) };
  } catch {
    return { status: 400, code: "INVALID_API_REQUEST" };
  }
}

// Only the field "file" is passed on.
export async function readUpload(request, maxBytes) {
  const { blob, ...failure } = await readBody(request, "multipart/form-data", maxBytes);
  if (!blob) return failure;
  try {
    const headers = { "Content-Type": request.headers.get("content-type") };
    const file = (await new Response(blob, { headers }).formData()).get("file");
    if (!(file instanceof File)) return { status: 400, code: "INVALID_API_REQUEST" };
    const data = new FormData();
    data.set("file", file);
    return { data };
  } catch {
    return { status: 400, code: "INVALID_API_REQUEST" };
  }
}
