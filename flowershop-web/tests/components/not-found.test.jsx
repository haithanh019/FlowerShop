import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NotFound from "@/app/not-found";

describe("NotFound", () => {
  it("renders the error message and a link to the homepage", () => {
    render(<NotFound />);

    expect(screen.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
    expect(screen.getByText("Trang bạn yêu cầu không tồn tại.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/");
  });
});
