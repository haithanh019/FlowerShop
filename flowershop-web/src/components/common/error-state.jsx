"use client";

import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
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
      className={cn("grid min-w-0 justify-items-center gap-5 px-4 py-10 text-center", className)}
    >
      <div role="alert" className="grid justify-items-center gap-3">
        <span className="mb-2 grid size-20 place-items-center rounded-full bg-danger-soft text-danger">
          <Icon name="warning" className="size-9" />
        </span>
        <p className="font-display text-2xl font-semibold text-foreground">Không thể tải dữ liệu</p>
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
