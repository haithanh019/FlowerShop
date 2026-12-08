import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import DesignSystemPreviewPage from "@/app/(storefront)/design-system-preview/page";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("PREVIEW_NOT_FOUND");
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

it("fails closed when the server preview flag is absent or not explicitly enabled", () => {
  for (const value of [undefined, "0", "true"]) {
    vi.stubEnv("FLOWERSHOP_UI_PREVIEW", value);
    expect(() => DesignSystemPreviewPage()).toThrow("PREVIEW_NOT_FOUND");
  }
});

it("retains all three shared preview regions when explicitly enabled", () => {
  vi.stubEnv("FLOWERSHOP_UI_PREVIEW", "1");
  render(<DesignSystemPreviewPage />);
  for (const name of [
    "Mẫu thành phần giao diện",
    "Mẫu phản hồi giao diện",
    "Mẫu trạng thái dữ liệu",
  ]) {
    expect(screen.getByRole("region", { name })).toBeVisible();
  }
});
