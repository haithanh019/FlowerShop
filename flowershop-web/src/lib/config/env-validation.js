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

// Run by scripts/check-env.mjs before a release. Without the public origin every sign-in is refused.
export function parseDeploymentEnv(env) {
  const origin = env.AUTH_APP_ORIGIN;
  if (!origin || !URL.canParse(origin) || new URL(origin).origin !== origin) {
    throw new Error("AUTH_APP_ORIGIN must be the public origin, without a trailing slash or path.");
  }
  if (!origin.startsWith("https:")) throw new Error("AUTH_APP_ORIGIN must use HTTPS.");
  if (env.FLOWERSHOP_UI_PREVIEW) throw new Error("FLOWERSHOP_UI_PREVIEW must not be set.");
  return Object.freeze({ ...parseServerEnv(env), appOrigin: origin });
}
