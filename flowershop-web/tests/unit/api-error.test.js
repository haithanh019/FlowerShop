// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  ApiError,
  createApiErrorFromBackend,
  createApiErrorFromBff,
  createApiErrorFromTransport,
  normalizeBackendFailure,
  unwrapBackendResult,
} from "@/lib/api/api-error";
import { TransportError } from "@/lib/api/fetch-json";

const result = (status, data = null, retryAfter = null) => ({ status, data, retryAfter });

describe("backend error normalization", () => {
  it.each([
    [404, "NOTIFICATION_NOT_FOUND"],
    [409, "ORDER_ALREADY_CANCELLED"],
    [409, "INSUFFICIENT_STOCK"],
    [409, "RESOURCE_LOCK_UNAVAILABLE"],
    [409, "UNIQUE_CONSTRAINT_VIOLATION"],
  ])("preserves verified code %s %s", (status, detail) => {
    expect(normalizeBackendFailure(result(status, { detail }))).toEqual({ status, code: detail });
  });

  it("uses the HTTP status instead of the body status", () => {
    expect(
      normalizeBackendFailure(result(400, { status: 409, detail: "INSUFFICIENT_STOCK" })),
    ).toEqual({ status: 400, code: "BACKEND_REQUEST_FAILED" });
  });

  it("does not trust arbitrary backend error codes or raw messages", () => {
    const data = {
      detail: "PRIVATE_SQL_ERROR",
      code: "INSUFFICIENT_STOCK",
      title: "password=secret",
    };
    expect(normalizeBackendFailure(result(409, data))).toEqual({
      status: 409,
      code: "BACKEND_REQUEST_FAILED",
    });
  });

  it("maps field names to camelCase, discarding raw values and unknown keys", () => {
    const data = {
      errors: {
        Email: ["secret"],
        "$.Quantity": ["invalid value"],
        email: ["duplicate"],
        Password: [],
        unknownSecret: ["private"],
        constructor: ["private"],
      },
    };
    expect(normalizeBackendFailure(result(400, data))).toEqual({
      status: 400,
      code: "VALIDATION_FAILED",
      fields: ["email", "quantity"],
    });
  });

  it("keeps generic validation failure for unsupported keys", () => {
    expect(normalizeBackendFailure(result(400, { errors: { "$.unknown": ["private"] } }))).toEqual({
      status: 400,
      code: "VALIDATION_FAILED",
    });
  });

  it("sanitizes OData error payloads", () => {
    expect(
      normalizeBackendFailure(
        result(400, { error: { message: "private", innererror: { stack: "secret" } } }),
      ),
    ).toEqual({ status: 400, code: "ODATA_QUERY_INVALID" });
  });

  it("distinguishes login 401 from a protected request", () => {
    const login = createApiErrorFromBackend(result(401), { endpointKey: "auth.login" });
    const protectedError = createApiErrorFromBackend(result(401), { endpointKey: "cart.get" });
    expect(login.code).toBe("INVALID_CREDENTIALS");
    expect(login.message).not.toBe(protectedError.message);
    expect(protectedError.status).toBe(401);
  });

  it.each([400, 401, 403, 404, 405, 409, 429])("handles empty HTTP %s", (status) => {
    const error = createApiErrorFromBackend(result(status));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, kind: "http", code: "BACKEND_REQUEST_FAILED" });
    expect(error.message.length).toBeGreaterThan(0);
  });

  it("never propagates backend 5xx details", () => {
    expect(
      normalizeBackendFailure(result(500, { detail: "secret", errors: { Email: ["secret"] } })),
    ).toEqual({ status: 500, code: "BACKEND_UNAVAILABLE" });
  });

  it("unwraps successful results and 204 without changing transport", () => {
    expect(unwrapBackendResult(result(201, { id: "sample" }))).toEqual({ id: "sample" });
    expect(unwrapBackendResult(result(204))).toBeNull();
    expect(() => unwrapBackendResult(result(409, { detail: "INSUFFICIENT_STOCK" }))).toThrow(
      ApiError,
    );
  });
});

describe("BFF and transport error normalization", () => {
  it("converts safe field names into immutable localized field errors", () => {
    const error = createApiErrorFromBff(
      result(400, {
        code: "VALIDATION_FAILED",
        fields: ["Email", "email", "unknown", "__proto__"],
        detail: "secret",
      }),
    );
    expect(error).toMatchObject({ code: "VALIDATION_FAILED", status: 400, kind: "http" });
    expect(Object.keys(error.fieldErrors)).toEqual(["email"]);
    expect(Object.isFrozen(error.fieldErrors)).toBe(true);
    expect(JSON.stringify(error)).not.toContain("secret");
  });

  it("ignores unrecognized or mismatched BFF codes", () => {
    expect(
      createApiErrorFromBff(result(403, { code: "INSUFFICIENT_STOCK", fields: ["Email"] })).code,
    ).toBe("BACKEND_REQUEST_FAILED");
    expect(createApiErrorFromBff(result(400, { code: "__proto__" })).code).toBe(
      "BACKEND_REQUEST_FAILED",
    );
  });

  it("preserves numeric Retry-After only for 429", () => {
    expect(createApiErrorFromBff(result(429, null, "15")).retryAfter).toBe(15);
    expect(createApiErrorFromBff(result(429, null, "0")).retryAfter).toBe(0);
    expect(createApiErrorFromBff(result(429, null, "invalid")).retryAfter).toBeNull();
    expect(createApiErrorFromBff(result(400, null, "15")).retryAfter).toBeNull();
  });

  it.each(["NETWORK_ERROR", "REQUEST_TIMEOUT", "REQUEST_ABORTED", "INVALID_JSON_RESPONSE"])(
    "distinguishes transport %s from an HTTP response",
    (code) => {
      expect(createApiErrorFromTransport(new TransportError(code))).toMatchObject({
        name: "ApiError",
        status: null,
        code,
        kind: "transport",
      });
    },
  );

  it("discards unknown transport details", () => {
    const error = createApiErrorFromTransport(new Error("private upstream connection"));
    expect(error.code).toBe("UNKNOWN_ERROR");
    expect(error.message).not.toContain("private");
  });

  it("rejects successful statuses in HTTP error constructors", () => {
    expect(() => createApiErrorFromBff(result(200))).toThrow(TypeError);
    expect(() => createApiErrorFromBackend(result(204))).toThrow(TypeError);
  });
});
