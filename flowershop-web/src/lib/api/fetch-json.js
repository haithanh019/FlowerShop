export class TransportError extends Error {
  constructor(code) {
    super(code);
    this.name = "TransportError";
    this.code = code;
  }
}

function isJson(response) {
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  return type === "application/json" || Boolean(type?.endsWith("+json"));
}

// HTTP failures are returned as results; transport/protocol failures throw.
export async function fetchJson(url, init, { fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  try {
    const response = await fetchImpl(url, {
      ...init,
      signal,
      redirect: "error",
      cache: "no-store",
    });
    const { status } = response;
    if (status < 200 || (status >= 300 && status < 400)) {
      throw new TransportError("INVALID_UPSTREAM_STATUS");
    }

    let data = null;
    if (status !== 204) {
      if (!isJson(response)) {
        if (response.ok) throw new TransportError("INVALID_JSON_RESPONSE");
      } else {
        try {
          data = await response.json();
        } catch (error) {
          if (signal.aborted) throw error;
          if (response.ok) throw new TransportError("INVALID_JSON_RESPONSE");
        }
      }
    }
    const retryAfter = response.headers.get("retry-after");
    return { status, data, retryAfter: /^\d{1,9}$/.test(retryAfter ?? "") ? retryAfter : null };
  } catch (error) {
    if (timeout.aborted) throw new TransportError("REQUEST_TIMEOUT");
    if (init.signal?.aborted) throw new TransportError("REQUEST_ABORTED");
    if (error instanceof TransportError) throw error;
    throw new TransportError("NETWORK_ERROR");
  }
}
