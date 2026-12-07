"use client";

import { createContext, useCallback, useContext, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GUEST_SESSION, SESSION_QUERY_KEY, requestSession } from "@/features/auth/session-client";

// Default keeps standalone shared-component previews and tests independent of providers.
const AuthContext = createContext({
  status: "guest",
  session: null,
  refreshSession: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export default function AuthProvider({ children }) {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: ({ signal }) => requestSession({ signal }),
    staleTime: 0,
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const refreshSession = useCallback(async () => {
    // Reset cancels the previous check and clears stale identity before the next check.
    await client.resetQueries({ queryKey: SESSION_QUERY_KEY, exact: true });
  }, [client]);
  const session = !query.isError && query.data?.authenticated ? query.data : null;
  const status = query.isError
    ? "unavailable"
    : session
      ? "authenticated"
      : query.isPending
        ? "loading"
        : "guest";

  useEffect(() => {
    if (!session) return;
    const remaining = Math.max(0, Date.parse(session.expiresAtUtc) - Date.now());
    // Cap at fifteen minutes even if the client clock is behind the server.
    const timer = setTimeout(
      () => {
        client.setQueryData(SESSION_QUERY_KEY, (current) =>
          current === session ? GUEST_SESSION : current,
        );
      },
      Math.min(remaining, 900_000),
    );
    return () => clearTimeout(timer);
  }, [client, session]);

  return (
    <AuthContext.Provider value={{ status, session, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}
