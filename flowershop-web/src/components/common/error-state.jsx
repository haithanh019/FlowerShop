"use client";

import Button from "@/components/ui/button";
import { ApiError } from "@/lib/api/api-error";
import { getErrorMessage } from "@/lib/api/error-codes";
import { cn } from "@/utils/cn";

export default function ErrorState({ error, onRetry, retrying = false, className }) {
  // Re-resolve trusted messages. Never render an arbitrary Error.message or raw response.
  const message =
    error instanceof ApiError
      ? getErrorMessage(error.code, error.status)
      : getErrorMessage("UNKNOWN_ERROR");

  return (
    <div
      className={cn(
        "grid min-w-0 justify-items-center gap-3 rounded-panel border border-border bg-surface p-6 text-center",
        className,
      )}
    >
      <div role="alert" className="grid justify-items-center gap-3">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className="size-10 text-danger"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v6m0 4h.01" />
        </svg>
        <p className="font-semibold text-danger">Không thể tải dữ liệu</p>
        <p className="max-w-sm text-sm text-muted wrap-break-word">{message}</p>
      </div>
      {typeof onRetry === "function" && (
        <Button variant="secondary" loading={retrying} onClick={onRetry}>
          {retrying ? "Đang thử lại..." : "Thử lại"}
        </Button>
      )}
    </div>
  );
}
