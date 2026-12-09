"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import LoadingState from "@/components/common/loading-state";
import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import { ApiError } from "@/lib/api/api-error";

const modes = [
  ["loading", "Loading"],
  ["skeleton", "Skeleton"],
  ["empty", "Empty"],
  ["error", "Error"],
];
const demoError = new ApiError({ code: "NETWORK_ERROR", kind: "transport" });

// Temporary design-system fixture: no real query, timers, mutation or persistence.
export default function DataStatePreview() {
  const [mode, setMode] = useState("skeleton");
  return (
    <div
      role="region"
      aria-labelledby="data-state-heading"
      className="mt-6 rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10"
    >
      <h2 id="data-state-heading" className="font-display text-2xl font-semibold text-primary">
        Mẫu trạng thái dữ liệu
      </h2>
      <p className="mt-2 text-sm text-muted">Chỉ minh họa, không gọi API.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {modes.map(([value, label]) => (
          <Button
            key={value}
            size="sm"
            variant={mode === value ? "primary" : "secondary"}
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="mt-5">
        {mode === "loading" && <LoadingState label="Đang tải sản phẩm..." />}
        {mode === "skeleton" && (
          <>
            <p role="status" className="sr-only">
              Đang tải danh sách sản phẩm...
            </p>
            <div
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
              data-testid="product-skeleton-grid"
            >
              {[0, 1, 2].map((id) => (
                <ProductCardSkeleton key={id} />
              ))}
            </div>
          </>
        )}
        {mode === "empty" && (
          <EmptyState
            title="Chưa có sản phẩm"
            description="Danh sách sản phẩm hiện đang trống."
            action={
              <Button variant="secondary" onClick={() => setMode("skeleton")}>
                Xem mẫu tải
              </Button>
            }
          />
        )}
        {mode === "error" && <ErrorState error={demoError} onRetry={() => setMode("ready")} />}
        {mode === "ready" && (
          <p role="status" className="text-sm font-medium text-success">
            Đã thử lại thành công (chỉ minh họa).
          </p>
        )}
      </div>
    </div>
  );
}
