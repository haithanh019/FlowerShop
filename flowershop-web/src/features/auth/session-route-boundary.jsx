"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { routeRedirect, safeReturnTo } from "@/lib/auth/route-access";
import { useAuth } from "@/providers/auth-provider";
import LoadingState from "@/components/common/loading-state";

// UX boundary only: each protected Server Component still requires its own server guard.
export default function SessionRouteBoundary({ children }) {
  const path = usePathname();
  const { status, session, loggingOut } = useAuth();
  const protectedPath = safeReturnTo(path);
  const destination =
    protectedPath && !loggingOut && status !== "loading"
      ? status === "unavailable"
        ? "/session-unavailable"
        : routeRedirect(protectedPath, status === "authenticated" ? session : null)
      : null;

  useEffect(() => {
    if (destination) window.location.replace(destination);
  }, [destination]);

  if (protectedPath && (loggingOut || status === "loading" || destination)) {
    return (
      <main className="mx-auto max-w-content px-4 py-12">
        <LoadingState label={loggingOut ? "Đang đăng xuất..." : "Đang kiểm tra phiên..."} />
      </main>
    );
  }
  return children;
}
