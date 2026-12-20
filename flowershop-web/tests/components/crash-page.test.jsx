import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import CrashPage from "@/components/common/crash-page";

it("hides the cause, reports it to the console and can retry", () => {
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  const retry = vi.fn();
  const error = new Error("secret detail");
  render(<CrashPage error={error} retry={retry} />);
  expect(screen.getByRole("alert")).not.toHaveTextContent("secret");
  expect(report).toHaveBeenCalledWith(error);
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(retry).toHaveBeenCalledOnce();
  expect(screen.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/");
  report.mockRestore();
});
