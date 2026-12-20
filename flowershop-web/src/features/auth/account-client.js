import { ApiError, createApiErrorFromBff, createApiErrorFromTransport } from "@/lib/api/api-error";
import { fetchJson, TransportError } from "@/lib/api/fetch-json";

// Calls one public account action. It never retries and sends no cookies.
export async function requestAccountAction(
  action,
  input,
  { signal, flag = "done", successStatus = 200 } = {},
  transportOptions,
) {
  let result;
  try {
    result = await fetchJson(
      `/api/auth/${action}`,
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
  if (result.status !== successStatus || result.data?.[flag] !== true) {
    throw new ApiError({ code: "INVALID_JSON_RESPONSE", kind: "transport" });
  }
  return true;
}
