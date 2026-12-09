import { ApiError } from "@/lib/api/api-error";
import { parseApiDateTime } from "@/utils/date-time";
import { AUTH_LIMITS } from "./auth.constants";

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMPACT_JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

function invalidResponse() {
  return new ApiError({ code: "INVALID_JSON_RESPONSE", kind: "transport" });
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isText(value, min, max) {
  return typeof value === "string" && value.trim().length >= min && value.length <= max;
}

function validateUtc(value) {
  try {
    if (typeof value !== "string" || !/(?:Z|\+00:00)$/.test(value)) throw invalidResponse();
    parseApiDateTime(value);
  } catch {
    throw invalidResponse();
  }
  return value;
}

export function readRegisterResponse(data) {
  if (
    !isRecord(data) ||
    typeof data.userId !== "string" ||
    data.userId.length !== 36 ||
    !GUID.test(data.userId) ||
    !isText(data.fullName, AUTH_LIMITS.fullNameMin, AUTH_LIMITS.fullNameMax) ||
    !isText(data.email, 1, AUTH_LIMITS.emailMax)
  ) {
    throw invalidResponse();
  }
  return {
    userId: data.userId,
    fullName: data.fullName,
    email: data.email,
    createdAtUtc: validateUtc(data.createdAtUtc),
  };
}

// Shape check only. This is NOT signature verification or authorization.
// This result must stay on the server; the session layer will consume it later.
export function readLoginResponse(data) {
  if (
    !isRecord(data) ||
    typeof data.accessToken !== "string" ||
    data.accessToken !== data.accessToken.trim() ||
    !COMPACT_JWT.test(data.accessToken) ||
    data.tokenType !== "Bearer"
  ) {
    throw invalidResponse();
  }
  return {
    accessToken: data.accessToken,
    expiresAtUtc: validateUtc(data.expiresAtUtc),
    tokenType: data.tokenType,
  };
}
