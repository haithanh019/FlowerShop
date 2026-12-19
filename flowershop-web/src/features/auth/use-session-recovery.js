"use client";

import { useEffect } from "react";
import { useAuth } from "@/providers/auth-provider";

// A private request can discover that the session ended or now belongs to another account.
// Refreshing lets the route boundary send guests to login; reloading renders the new account.
export function useSessionRecovery(error) {
  const { refreshSession } = useAuth();
  useEffect(() => {
    if (error?.code === "ACCOUNT_CHANGED") window.location.reload();
    else if (error?.status === 401) void refreshSession();
  }, [error, refreshSession]);
}
