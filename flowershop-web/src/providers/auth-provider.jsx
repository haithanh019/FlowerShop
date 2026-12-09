"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GUEST_SESSION, SESSION_QUERY_KEY, requestSession } from "@/features/auth/session-client";
import { requestLogout } from "@/features/auth/logout-client";
import { publishSessionChange, SESSION_CHANGE_KEY } from "@/features/auth/session-events";
import { clearPrivateCache } from "@/lib/query/private-cache";
import { safeReturnTo } from "@/lib/auth/route-access";

// Standalone shared-component previews and tests have no authenticated identity.
const AuthContext = createContext({
  status: "guest",
  session: null,
  loggingOut: false,
  refreshSession: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export default function AuthProvider({ children }) {
  const client = useQueryClient();
  const logoutFlight = useRef(null);
  const previousSession = useRef(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const query = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async ({ signal }) => {
      const data = await requestSession({ signal });
      return data.authenticated && Date.parse(data.expiresAtUtc) <= Date.now()
        ? GUEST_SESSION
        : data;
    },
    staleTime: 0,
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const refreshSession = useCallback(
    async ({ broadcast = false } = {}) => {
      // Reset cancels the previous check and clears stale identity before the next check.
      const reset = client.resetQueries({ queryKey: SESSION_QUERY_KEY, exact: true });
      const cleanup = clearPrivateCache(client);
      if (broadcast) publishSessionChange();
      await Promise.all([reset, cleanup]);
    },
    [client],
  );
  const logout = useCallback(() => {
    if (logoutFlight.current) return logoutFlight.current;
    setLoggingOut(true);
    const operation = (async () => {
      try {
        await requestLogout();
        await client.cancelQueries({ queryKey: SESSION_QUERY_KEY, exact: true });
        client.setQueryData(SESSION_QUERY_KEY, GUEST_SESSION);
        await clearPrivateCache(client);
        publishSessionChange();
        // Remain in the transition state until the caller replaces the document.
      } catch (error) {
        setLoggingOut(false);
        // A lost response may mean the cookie was cleared. Recheck rather than guess.
        if (error?.kind === "transport" || error?.status >= 500 || !error?.status) {
          void refreshSession();
        }
        throw error;
      } finally {
        logoutFlight.current = null;
      }
    })();
    logoutFlight.current = operation;
    return operation;
  }, [client, refreshSession]);
  const session = !query.isError && query.data?.authenticated ? query.data : null;
  const status = query.isError
    ? "unavailable"
    : session
      ? "authenticated"
      : query.isPending
        ? "loading"
        : "guest";

  useEffect(() => {
    if (
      status !== "authenticated" ||
      (previousSession.current && previousSession.current !== session)
    ) {
      void clearPrivateCache(client);
    }
    previousSession.current = session;
  }, [client, status, session]);

  useEffect(() => {
    if (!session) return;
    const remaining = Math.max(0, Date.parse(session.expiresAtUtc) - Date.now());
    const timer = setTimeout(
      () => {
        // A stale timer must not erase a newer session. Cancel in-flight checks before eviction.
        if (client.getQueryData(SESSION_QUERY_KEY) !== session) return;
        void client.cancelQueries({ queryKey: SESSION_QUERY_KEY, exact: true });
        client.setQueryData(SESSION_QUERY_KEY, GUEST_SESSION);
        void clearPrivateCache(client);
      },
      Math.min(remaining, 900_000),
    );
    return () => clearTimeout(timer);
  }, [client, session]);

  useEffect(() => {
    function revalidateDocument() {
      void refreshSession();
      // Discard stale RSC/router caches when another tab changes identity, or on BFCache restore.
      if (safeReturnTo(window.location.pathname)) window.location.reload();
    }
    function onStorage(event) {
      if (event.key === SESSION_CHANGE_KEY && event.newValue === "changed") revalidateDocument();
    }
    function onPageShow(event) {
      if (event.persisted) revalidateDocument();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [refreshSession]);

  return (
    <AuthContext.Provider value={{ status, session, refreshSession, logout, loggingOut }}>
      {children}
    </AuthContext.Provider>
  );
}
