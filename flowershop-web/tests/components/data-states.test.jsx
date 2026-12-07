import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Spinner from "@/components/ui/spinner";
import Skeleton from "@/components/ui/skeleton";
import LoadingState from "@/components/common/loading-state";
import ProductCardSkeleton from "@/components/common/product-card-skeleton";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import DataStatePreview from "@/components/common/data-state-preview";
import { ApiError } from "@/lib/api/api-error";

const networkError = () => new ApiError({ code: "NETWORK_ERROR", kind: "transport" });

describe("decorative loading indicators", () => {
  it("renders a decorative default spinner with motion-safe animation", () => {
    const { container } = render(<Spinner />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.firstElementChild).toHaveClass("size-6", "motion-safe:animate-spin");
  });
  it("supports spinner sizes and caller classes", () => {
    const { container, rerender } = render(<Spinner size="sm" className="text-primary" />);
    expect(container.firstElementChild).toHaveClass("size-4", "text-primary");
    rerender(<Spinner size="lg" />);
    expect(container.firstElementChild).toHaveClass("size-8");
  });
  it("renders an aria-hidden skeleton with caller dimensions", () => {
    const { container } = render(<Skeleton className="h-8 w-full" />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.firstElementChild).toHaveClass(
      "bg-border",
      "motion-safe:animate-pulse",
      "h-8",
      "w-full",
    );
  });
  it("renders a decorative product card without fake product actions", () => {
    const { container } = render(<ProductCardSkeleton />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll(".bg-border")).toHaveLength(5);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("LoadingState", () => {
  it("announces the default loading label", () => {
    render(<LoadingState />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải dữ liệu...");
  });
  it("supports a custom loading label and classes", () => {
    render(<LoadingState label="Đang tải giỏ hàng..." className="min-h-32" />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải giỏ hàng...");
    expect(screen.getByRole("status")).toHaveClass("min-h-32");
  });
});

describe("EmptyState", () => {
  it("renders a default message without an implicit action", () => {
    render(<EmptyState />);
    expect(screen.getByText("Chưa có dữ liệu")).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("supports contextual title, description and action", () => {
    const action = vi.fn();
    render(
      <EmptyState
        title="Giỏ hàng trống"
        description="Hãy chọn hoa."
        action={<button onClick={action}>Khám phá</button>}
      />,
    );
    expect(screen.getByText("Giỏ hàng trống")).toBeVisible();
    expect(screen.getByText("Hãy chọn hoa.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Khám phá" }));
    expect(action).toHaveBeenCalledTimes(1);
  });
});

describe("ErrorState", () => {
  it("announces a known safe API error without trusting its message property", () => {
    const error = networkError();
    error.message = "private backend message";
    render(<ErrorState error={error} />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Không thể kết nối đến hệ thống.");
    expect(alert).not.toHaveTextContent("private backend message");
  });
  it("replaces arbitrary exceptions with a generic message", () => {
    render(<ErrorState error={new Error("SQL secret and stack")} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Đã xảy ra lỗi. Vui lòng thử lại sau.");
    expect(screen.queryByText(/SQL secret/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
  it("retries only on an explicit action when provided", () => {
    const onRetry = vi.fn();
    render(<ErrorState error={networkError()} onRetry={onRetry} />);
    expect(onRetry).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it("prevents repeated retry actions while retrying", () => {
    const onRetry = vi.fn();
    render(<ErrorState error={networkError()} onRetry={onRetry} retrying />);
    const button = screen.getByRole("button", { name: "Đang thử lại..." });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    expect(onRetry).not.toHaveBeenCalled();
  });
});

it("switches between demo states and simulates explicit retry", () => {
  render(<DataStatePreview />);
  const region = within(screen.getByRole("region", { name: "Mẫu trạng thái dữ liệu" }));
  expect(region.getByRole("status")).toHaveTextContent("Đang tải danh sách sản phẩm...");
  fireEvent.click(region.getByRole("button", { name: "Loading" }));
  expect(region.getByRole("status")).toHaveTextContent("Đang tải sản phẩm...");
  fireEvent.click(region.getByRole("button", { name: "Empty" }));
  expect(region.getByText("Chưa có sản phẩm")).toBeVisible();
  fireEvent.click(region.getByRole("button", { name: "Error" }));
  expect(region.getByRole("alert")).toBeVisible();
  fireEvent.click(region.getByRole("button", { name: "Thử lại" }));
  expect(region.getByRole("status")).toHaveTextContent("Đã thử lại thành công");
  expect(region.queryByRole("alert")).not.toBeInTheDocument();
});
