import { readSessionCookie, readSessionHints, sessionCookieName } from "@/lib/auth/session-reader";
import { bffFailure } from "./bff-response";
import { isTrustedRequest } from "./private-bff";
import { buildBackendUrl } from "./request-path";

const failure = (code, status) => bffFailure(code, status, { vary: "Cookie" });

// Passes the signals of the Backend on, so the browser needs neither its address nor the token.
// The Backend validates the token and closes the stream when it expires.
export async function handleChatEvents(request, backendOrigin, configuredOrigin) {
  if (!isTrustedRequest(request, configuredOrigin)) return failure("AUTH_ORIGIN_REJECTED", 403);
  const token = readSessionCookie(
    request.headers.get("cookie"),
    sessionCookieName(request, configuredOrigin),
  );
  const session = readSessionHints(token);
  if (!session) return failure("SESSION_REQUIRED", 401);

  let response;
  try {
    response = await fetch(
      buildBackendUrl(backendOrigin, session.role === "Admin" ? "adminChat.events" : "chat.events"),
      {
        headers: { Accept: "text/event-stream", Authorization: `Bearer ${token}` },
        signal: request.signal,
        redirect: "error",
        cache: "no-store",
      },
    );
  } catch {
    return failure("NETWORK_ERROR", 502);
  }
  if (response.status === 401) return failure("SESSION_REQUIRED", 401);
  if (!response.ok) return failure("BACKEND_UNAVAILABLE", 502);
  return new Response(response.body, {
    headers: {
      "Content-Type": "text/event-stream",
      // Compression or buffering on the way would hold the signals back.
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
      Vary: "Cookie",
    },
  });
}
