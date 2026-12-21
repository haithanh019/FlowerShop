import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import CustomerHeader from "@/components/layouts/customer-header";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("q=hoa+lan"),
  usePathname: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue("/");
});

describe("CustomerHeader", () => {
  it("renders the brand, navigation and current page", () => {
    render(<CustomerHeader />);
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FlowerShop – Trang chủ" })).toHaveAttribute(
      "href",
      "/",
    );
    const nav = screen.getByRole("navigation", { name: "Điều hướng cửa hàng" });
    expect(within(nav).getByRole("link", { name: "Trang chủ" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: "Danh mục" })).toHaveAttribute(
      "href",
      "/categories",
    );
  });
  it("marks only the exact current page and highlights nested product paths", () => {
    vi.mocked(usePathname).mockReturnValue("/products/abc");
    const { rerender } = render(<CustomerHeader />);
    const product = screen.getByRole("link", { name: "Sản phẩm" });
    expect(product).toHaveClass("border-white");
    expect(product).not.toHaveAttribute("aria-current");
    vi.mocked(usePathname).mockReturnValue("/products");
    rerender(<CustomerHeader />);
    expect(product).toHaveAttribute("aria-current", "page");
  });
  it("keeps the current search text", () => {
    render(<CustomerHeader />);
    expect(screen.getByRole("searchbox")).toHaveValue("hoa lan");
  });
  it("uses a native GET search form with a named query parameter", () => {
    render(<CustomerHeader />);
    const form = screen.getByRole("search", { name: "Tìm kiếm sản phẩm" });
    expect(form).toHaveAttribute("action", "/products");
    expect(form).toHaveAttribute("method", "get");
    const field = within(form).getByRole("searchbox", { name: "Từ khóa sản phẩm" });
    expect(field).toHaveAttribute("name", "q");
    expect(field).toHaveAttribute("maxlength", "250");
    expect(within(form).getByRole("button", { name: "Tìm kiếm" })).toHaveAttribute(
      "type",
      "submit",
    );
  });
  it("exposes account destinations and closes the disclosure on Escape", () => {
    render(<CustomerHeader />);
    const summary = screen.getByLabelText("Tài khoản");
    const details = summary.closest("details");
    details.open = true;
    expect(screen.getByText("Đăng nhập")).toHaveAttribute("href", "/login");
    expect(screen.getByText("Đăng ký")).toHaveAttribute("href", "/register");
    fireEvent.keyDown(summary, { key: "Escape" });
    expect(details).not.toHaveAttribute("open");
    expect(summary).toHaveFocus();
  });
  it("closes the account menu on a press outside it, not on one inside", () => {
    render(<CustomerHeader />);
    const details = screen.getByLabelText("Tài khoản").closest("details");
    details.open = true;
    fireEvent.pointerDown(screen.getByText("Đăng nhập"));
    expect(details).toHaveAttribute("open");
    fireEvent.pointerDown(document.body);
    expect(details).not.toHaveAttribute("open");
  });
  it("provides accessible cart and skip links", () => {
    render(<CustomerHeader />);
    expect(screen.getByRole("link", { name: "Giỏ hàng" })).toHaveAttribute("href", "/cart");
    expect(screen.getByRole("link", { name: "Đến nội dung chính" })).toHaveAttribute(
      "href",
      "#main-content",
    );
  });
});
