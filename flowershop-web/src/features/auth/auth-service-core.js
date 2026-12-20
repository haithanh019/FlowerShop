import { ApiError, createApiErrorFromTransport, unwrapBackendResult } from "@/lib/api/api-error";
import { TransportError } from "@/lib/api/fetch-json";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./auth.schema";
import { readLoginResponse, readRegisterResponse } from "./auth-response";

function validatedBody(schema, input) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((issue) => issue.path[0]))].filter((field) =>
      Object.hasOwn(schema.shape, field),
    );
    throw new ApiError({ status: 400, code: "VALIDATION_FAILED", fields });
  }
  return parsed.data;
}

// Dependency-injected implementation for testing. Import auth.service.js from server code.
// Never call this from a Client Component or return the login result to a browser.
export function createAuthService(client) {
  async function send(key, body, options, expectedStatus, readResponse) {
    let result;
    try {
      result = await client.request(key, { body, ...options });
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

  // These actions answer 204 without a body.
  const action = (key, schema) => async (input, options) =>
    send(key, validatedBody(schema, input), options, 204, () => true);

  // options: { signal, clientAddress }
  return Object.freeze({
    async register(input, options) {
      const body = validatedBody(registerSchema, input);
      return send("auth.register", body, options, 201, readRegisterResponse);
    },
    async login(input, options) {
      const body = validatedBody(loginSchema, input);
      return send("auth.login", body, options, 200, readLoginResponse);
    },
    forgotPassword: action("auth.forgotPassword", forgotPasswordSchema),
    resetPassword: action("auth.resetPassword", resetPasswordSchema),
    verifyEmail: action("auth.verifyEmail", verifyEmailSchema),
  });
}
