import { getErrorMessage, isKnownBackendCode, isKnownBffCode } from "./error-codes";
import { TransportError } from "./fetch-json";

const GENERIC_CODE = "BACKEND_REQUEST_FAILED";
const FIELD_MESSAGE = "Giá trị không hợp lệ. Vui lòng kiểm tra lại.";
// DTO and query field names from the integration guide. Never echo arbitrary keys.
const FIELDS = [
  "email",
  "password",
  "confirmPassword",
  "fullName",
  "phoneNumber",
  "recipientName",
  "recipientPhone",
  "addressLine",
  "ward",
  "district",
  "province",
  "countryCode",
  "postalCode",
  "productId",
  "quantity",
  "checkoutRequestId",
  "shippingAddressId",
  "paymentMethod",
  "note",
  "voucherCode",
  "name",
  "slug",
  "description",
  "price",
  "categoryId",
  "stockQuantity",
  "isActive",
  "imageIds",
  "file",
  "status",
  "orderItemId",
  "rating",
  "comment",
  "moderationReason",
  "code",
  "discountType",
  "discountValue",
  "minOrderAmount",
  "maxDiscountAmount",
  "usageLimit",
  "perUserLimit",
  "startAt",
  "endAt",
  "page",
  "pageSize",
  "userId",
  "customerUserId",
  "orderCodeKeyword",
  "codeKeyword",
  "sort",
  "isRead",
  "type",
  "key",
  "id",
  "orderId",
  "reviewId",
  "addressId",
  "voucherId",
  "cartItemId",
  "notificationId",
  "imageId",
];
const FIELD_NAMES = new Map(FIELDS.map((field) => [field.toLowerCase(), field]));
const TRANSPORT_CODES = new Set([
  "NETWORK_ERROR",
  "REQUEST_TIMEOUT",
  "REQUEST_ABORTED",
  "INVALID_UPSTREAM_STATUS",
  "INVALID_JSON_RESPONSE",
  "UNEXPECTED_SUCCESS_STATUS",
  "INVALID_NEXT_LINK",
]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function fieldName(value) {
  if (typeof value !== "string") return undefined;
  // Accept flat MVC keys and JSON paths such as $.Email only.
  return FIELD_NAMES.get(value.replace(/^\$\./, "").toLowerCase());
}

function validationFields(errors) {
  if (!isRecord(errors)) return [];
  const fields = new Set();
  for (const [key, messages] of Object.entries(errors)) {
    const name = fieldName(key);
    if (
      name &&
      Array.isArray(messages) &&
      messages.some((message) => typeof message === "string" && message.length > 0)
    ) {
      fields.add(name);
    }
  }
  return [...fields];
}

function safeFields(fields) {
  if (!Array.isArray(fields)) return [];
  return [...new Set(fields.map(fieldName).filter(Boolean))];
}

function assertHttpFailure(status) {
  if (!Number.isInteger(status) || status < 400 || status > 599) {
    throw new TypeError("Expected an HTTP error status");
  }
}

// HTTP status is authoritative. Only safe codes and field names cross the BFF boundary.
export function normalizeBackendFailure({ status, data }, { endpointKey } = {}) {
  assertHttpFailure(status);
  if (status >= 500) return { status, code: "BACKEND_UNAVAILABLE" };
  if (status === 401 && endpointKey === "auth.login")
    return { status, code: "INVALID_CREDENTIALS" };
  if (isRecord(data)) {
    if (status === 400 && isRecord(data.errors)) {
      const fields = validationFields(data.errors);
      return { status, code: "VALIDATION_FAILED", ...(fields.length ? { fields } : {}) };
    }
    if (status === 400 && isRecord(data.error)) return { status, code: "ODATA_QUERY_INVALID" };
    if (isKnownBackendCode(data.detail, status)) return { status, code: data.detail };
  }
  return { status, code: GENERIC_CODE };
}

function retrySeconds(value, status) {
  return status === 429 && typeof value === "string" && /^\d{1,9}$/.test(value)
    ? Number(value)
    : null;
}

export class ApiError extends Error {
  constructor({
    status = null,
    code = "UNKNOWN_ERROR",
    fields = [],
    retryAfter = null,
    kind = "http",
  } = {}) {
    super(getErrorMessage(code, status));
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.kind = kind;
    this.retryAfter = retryAfter;
    this.fieldErrors = Object.freeze(
      Object.fromEntries(fields.map((field) => [field, FIELD_MESSAGE])),
    );
  }
}

export function createApiErrorFromBackend(result, options) {
  return new ApiError({
    ...normalizeBackendFailure(result, options),
    retryAfter: retrySeconds(result.retryAfter, result.status),
  });
}

export function createApiErrorFromBff({ status, data, retryAfter }) {
  assertHttpFailure(status);
  const code = isKnownBffCode(data?.code, status) ? data.code : GENERIC_CODE;
  return new ApiError({
    status,
    code,
    fields: code === "VALIDATION_FAILED" ? safeFields(data.fields) : [],
    retryAfter: retrySeconds(retryAfter, status),
  });
}

export function createApiErrorFromTransport(error) {
  const code =
    error instanceof TransportError && TRANSPORT_CODES.has(error.code)
      ? error.code
      : "UNKNOWN_ERROR";
  return new ApiError({ code, kind: "transport" });
}

// Feature services can opt in without changing the low-level transport result contract.
export function unwrapBackendResult(result, options) {
  if (result.status >= 400) throw createApiErrorFromBackend(result, options);
  return result.data;
}
