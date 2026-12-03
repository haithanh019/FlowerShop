import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/(storefront)/page";

describe("HomePage", () => {
  it("renders the storefront heading and description", () => {
    render(<HomePage />);

    expect(screen.getByRole("heading", { level: 1, name: "FlowerShop" })).toBeVisible();
    expect(screen.getByText("Cửa hàng hoa trực tuyến.")).toBeVisible();
  });
});
