import { ApiError } from "@/lib/api/api-error";
import { TransportError } from "@/lib/api/fetch-json";
import { readSessionHints } from "./session-reader";

// Never expose this internal result (including accessToken) to a Client Component.
// Backend verifies signature, lifetime, issuer, audience, current role and active user.
export async function verifySession(token, getClient, { signal, now = Date.now } = {}) {
  const hints = readSessionHints(token, now());
  if (!hints) return null;
  let result;
  try {
    const client = getClient();
    result =
      hints.role === "Customer"
        ? await client.request("profile.get", { accessToken: token, signal })
        : await client.request("adminProducts.list", {
            accessToken: token,
            signal,
            query: { $top: 1, $select: "Id" },
          });
  } catch (error) {
    if (error instanceof TransportError && error.code === "REQUEST_TIMEOUT") {
      throw new ApiError({ status: 504, code: "REQUEST_TIMEOUT" });
    }
    throw new ApiError({ status: 503, code: "BFF_UNAVAILABLE" });
  }
  if ([401, 403].includes(result.status) || (hints.role === "Customer" && result.status === 404)) {
    return null;
  }
  if (result.status !== 200) throw new ApiError({ status: 502, code: "BACKEND_UNAVAILABLE" });
  const valid =
    hints.role === "Customer"
      ? typeof result.data?.userId === "string" && result.data.userId.toLowerCase() === hints.userId
      : Array.isArray(result.data?.value);
  if (!valid) throw new ApiError({ status: 502, code: "INVALID_JSON_RESPONSE" });
  // The token may have expired while awaiting the backend.
  if (!readSessionHints(token, now())) return null;
  return { ...hints, accessToken: token };
}
