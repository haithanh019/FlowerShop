import { ApiError, createApiErrorFromBff, createApiErrorFromTransport } from "@/lib/api/api-error";
import { fetchJson, TransportError } from "@/lib/api/fetch-json";
import { isGuid } from "@/lib/odata/odata-dto";
import { parseApiDateTime } from "@/utils/date-time";

export const SESSION_QUERY_KEY = Object.freeze(["auth", "session"]);
export const GUEST_SESSION = Object.freeze({ authenticated: false });

function invalid() {
  return new ApiError({ code: "INVALID_JSON_RESPONSE", kind: "transport" });
}

export function readPublicSession(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw invalid();
  if (data.authenticated === false && Object.keys(data).length === 1) return GUEST_SESSION;
  if (
    data.authenticated !== true ||
    Object.keys(data).length !== 4 ||
    !isGuid(data.accountId) ||
    !["Customer", "Admin"].includes(data.role) ||
    typeof data.expiresAtUtc !== "string"
  )
    throw invalid();
  try {
    if (!data.expiresAtUtc.endsWith("Z")) throw invalid();
    parseApiDateTime(data.expiresAtUtc);
  } catch {
    throw invalid();
  }
  return {
    authenticated: true,
    accountId: data.accountId,
    role: data.role,
    expiresAtUtc: data.expiresAtUtc,
  };
}

export async function requestSession({ signal } = {}, transportOptions) {
  let result;
  try {
    result = await fetchJson(
      "/api/auth/session",
      {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
        signal,
      },
      { timeoutMs: 15000, ...transportOptions },
    );
  } catch (error) {
    if (error instanceof TransportError) throw createApiErrorFromTransport(error);
    throw new ApiError();
  }
  if (result.status >= 400) throw createApiErrorFromBff(result);
  if (result.status !== 200) throw invalid();
  return readPublicSession(result.data);
}
