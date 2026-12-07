import { ApiError, createApiErrorFromBff, createApiErrorFromTransport } from "@/lib/api/api-error";
import { fetchJson, TransportError } from "@/lib/api/fetch-json";

export async function requestRegistration(input, { signal } = {}, transportOptions) {
  let result;
  try {
    result = await fetchJson(
      "/api/auth/register",
      {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        credentials: "omit",
        body: JSON.stringify(input),
        signal,
      },
      { timeoutMs: 15000, ...transportOptions },
    );
  } catch (error) {
    if (error instanceof TransportError) throw createApiErrorFromTransport(error);
    throw new ApiError();
  }
  if (result.status >= 400) throw createApiErrorFromBff(result);
  if (result.status !== 201 || result.data?.registered !== true) {
    throw new ApiError({ code: "INVALID_JSON_RESPONSE", kind: "transport" });
  }
  return true;
}
