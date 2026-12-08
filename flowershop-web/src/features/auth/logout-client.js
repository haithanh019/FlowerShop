import { ApiError, createApiErrorFromBff, createApiErrorFromTransport } from "@/lib/api/api-error";
import { fetchJson, TransportError } from "@/lib/api/fetch-json";

export async function requestLogout({ signal } = {}, transportOptions) {
  let result;
  try {
    result = await fetchJson(
      "/api/auth/logout",
      {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        credentials: "same-origin",
        body: "{}",
        signal,
      },
      transportOptions,
    );
  } catch (error) {
    if (error instanceof TransportError) throw createApiErrorFromTransport(error);
    throw new ApiError();
  }
  if (result.status >= 400) throw createApiErrorFromBff(result);
  if (result.status !== 204 || result.data !== null) {
    throw new ApiError({ code: "INVALID_JSON_RESPONSE", kind: "transport" });
  }
}
