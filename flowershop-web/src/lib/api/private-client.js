import { createApiErrorFromBff, createApiErrorFromTransport } from "./api-error";
import { getEndpoint } from "./endpoints";
import { fetchJson, TransportError } from "./fetch-json";
import { ACCOUNT_HEADER, buildPrivateBffPath, UPLOAD_TIMEOUT_MS } from "./request-path";

// accountId is the account the page was rendered for, so the BFF can refuse a request made after
// another tab signed in as someone else. The session cookie itself stays HttpOnly.
export async function requestPrivateApi(
  key,
  { accountId, params, query, body, signal } = {},
  transportOptions,
) {
  const path = buildPrivateBffPath(key, params, query);
  const isUpload = body instanceof FormData;
  let result;
  try {
    result = await fetchJson(
      path,
      {
        method: getEndpoint(key).method,
        headers: {
          Accept: "application/json",
          [ACCOUNT_HEADER]: accountId,
          // The browser adds the multipart boundary itself.
          ...(body !== undefined && !isUpload && { "Content-Type": "application/json" }),
        },
        credentials: "same-origin",
        body: body === undefined || isUpload ? body : JSON.stringify(body),
        signal,
      },
      { timeoutMs: isUpload ? UPLOAD_TIMEOUT_MS + 5000 : 15000, ...transportOptions },
    );
  } catch (error) {
    if (error instanceof TransportError) throw createApiErrorFromTransport(error);
    throw error;
  }
  if (result.status >= 400) throw createApiErrorFromBff(result);
  return result.data;
}
