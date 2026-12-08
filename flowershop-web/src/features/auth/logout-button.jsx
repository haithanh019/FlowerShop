"use client";

import Button from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";
import { getErrorMessage } from "@/lib/api/error-codes";
import { ApiError } from "@/lib/api/api-error";
import { notify } from "@/lib/ui/notify";

export default function LogoutButton({ className }) {
  const { status, loggingOut, logout } = useAuth();
  if (status !== "authenticated") return null;

  async function submit() {
    try {
      await logout();
      // Discard the old Next router cache, client state and private data in the document.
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
