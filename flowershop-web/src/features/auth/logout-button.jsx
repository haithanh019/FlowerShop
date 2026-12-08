"use client";

import Button from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";
import { getErrorMessage } from "@/lib/api/error-codes";
import { ApiError } from "@/lib/api/api-error";
import { notify } from "@/lib/ui/notify";

export default function LogoutButton({ className }) {
  const { status, loggingOut, logout } = useAuth();
  // Session verification may fail while the HttpOnly cookie still exists.
  // Browser logout requires no upstream request and remains safe in that state.
  if (status !== "authenticated" && status !== "unavailable") return null;

  async function submit() {
    try {
      await logout();
      window.location.replace("/");
    } catch (error) {
      notify(
        "error",
        error instanceof ApiError
          ? getErrorMessage(error.code, error.status)
          : getErrorMessage("UNKNOWN_ERROR"),
      );
    }
  }

  return (
    <Button variant="ghost" loading={loggingOut} onClick={submit} className={className}>
      Đăng xuất
    </Button>
  );
}
