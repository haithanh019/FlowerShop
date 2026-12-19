import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getBackendClient } from "@/lib/api/server-client";
import { readSessionCookie, sessionCookieName } from "./session-reader";
import { verifySession } from "./session-verifier";
import { routeRedirect } from "./route-access";

// React cache is request-scoped for Server Components; never cache across users.
const getServerSession = cache(async () => {
  const requestHeaders = await headers();
  // Explicit public origin is required behind a proxy or for HTTPS loopback.
  // No forwarding headers are used to determine cookie security.
  const configuredOrigin = process.env.AUTH_APP_ORIGIN;
  if (configuredOrigin === undefined && !requestHeaders.get("host")) {
    throw new Error("Missing request host");
  }
  const request = new Request(configuredOrigin ?? "http://localhost", {
    headers: requestHeaders,
  });
  const name = sessionCookieName(request, configuredOrigin);
  if (!name) throw new Error("Invalid authentication origin configuration");
  return verifySession(readSessionCookie(requestHeaders.get("cookie"), name), getBackendClient);
});

export async function requireRouteRole(path) {
  let session;
  try {
    session = await getServerSession();
  } catch {
    redirect("/session-unavailable");
  }
  const destination = routeRedirect(path, session);
  if (destination) redirect(destination);
  // Only the account id may reach Client Components, never the session or accessToken.
  return session.userId;
}
