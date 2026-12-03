const ORIGIN_PATTERN = /^https?:\/\/[^/?#\\\s@%]+\/?$/i;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function invalidOrigin() {
  return new Error(
    "BACKEND_API_URL must be an HTTP(S) origin without credentials, path, query or fragment.",
  );
}

export function parseServerEnv(env) {
  const value = env.BACKEND_API_URL;

  if (typeof value !== "string" || value.trim() === "") {
    throw new Error("BACKEND_API_URL is required.");
  }

  if (!ORIGIN_PATTERN.test(value) || value !== value.trim()) {
    throw invalidOrigin();
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw invalidOrigin();
  }

  if (url.port === "0") {
    throw invalidOrigin();
  }

  if (
    url.protocol !== "https:" &&
    !(env.NODE_ENV === "development" && LOOPBACK_HOSTS.has(url.hostname))
  ) {
    throw new Error("BACKEND_API_URL must use HTTPS; HTTP is allowed only for local development.");
  }

  return Object.freeze({ backendApiUrl: url.origin });
}
