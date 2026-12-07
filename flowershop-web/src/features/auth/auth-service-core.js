import { ApiError, createApiErrorFromTransport, unwrapBackendResult } from "@/lib/api/api-error";
import { TransportError } from "@/lib/api/fetch-json";
import { loginSchema, registerSchema } from "./auth.schema";
import { readLoginResponse, readRegisterResponse } from "./auth-response";

const LOGIN_FIELDS = ["email", "password"];
const REGISTER_FIELDS = ["fullName", "email", "password", "confirmPassword"];

function validatedBody(schema, input, allowedFields) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((issue) => issue.path[0]))].filter((field) =>
      allowedFields.includes(field),
    );
    throw new ApiError({ status: 400, code: "VALIDATION_FAILED", fields });
  }
  return parsed.data;
}

// Dependency-injected implementation for testing. Import auth.service.js from server code.
// Never call this from a Client Component or return the login result to a browser.
export function createAuthService(client) {
  async function send(key, body, signal, expectedStatus, readResponse) {
    let result;
    try {
      result = await client.request(key, { body, signal });
    } catch (error) {
      if (error instanceof TransportError) throw createApiErrorFromTransport(error);
      throw error;
    }
    const data = unwrapBackendResult(result, { endpointKey: key });
    if (result.status !== expectedStatus) {
      throw new ApiError({ code: "UNEXPECTED_SUCCESS_STATUS", kind: "transport" });
    }
    return readResponse(data);
  }

  return Object.freeze({
    async register(input, { signal } = {}) {
      const body = validatedBody(registerSchema, input, REGISTER_FIELDS);
      return send("auth.register", body, signal, 201, readRegisterResponse);
    },
    async login(input, { signal } = {}) {
      const body = validatedBody(loginSchema, input, LOGIN_FIELDS);
      return send("auth.login", body, signal, 200, readLoginResponse);
    },
  });
}
