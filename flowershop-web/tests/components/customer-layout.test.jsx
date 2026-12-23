import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import CustomerFooter from "@/components/layouts/customer-footer";
import MobileNavigation from "@/components/layouts/mobile-navigation";
import StorefrontLayout from "@/app/(storefront)/layout";
import { getChatPanel } from "@/features/chat/chat-panel-state";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("q=hoa+lan"),
  usePathname: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue("/");
});

describe("CustomerFooter", () => {
  it("renders a contentinfo landmark and scoped shopping links", () => {
    render(<CustomerFooter />);
    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Thôn Trung Đức, Xã Đông Trạch, Tỉnh Quảng Trị");
    const nav = within(footer).getByRole("navigation", { name: "Khám phá cửa hàng" });
    expect(within(nav).getAllByRole("link")).toHaveLength(4);
    expect(within(nav).getByRole("link", { name: "Giỏ hàng" })).toHaveAttribute("href", "/cart");
  });
  it("provides only the known support and policy routes", () => {
    render(<CustomerFooter />);
    const nav = screen.getByRole("navigation", { name: "Thông tin và hỗ trợ" });
    expect(within(nav).getByRole("link", { name: "Hỗ trợ khách hàng" })).toHaveAttribute(
      "href",
      "/support",
    );
    expect(within(nav).getByRole("link", { name: "Chính sách cửa hàng" })).toHaveAttribute(
      "href",
      "/policies",
    );
    expect(within(nav).getAllByRole("link")).toHaveLength(2);
  });
});

describe("MobileNavigation", () => {
  it("renders the main destinations, the chat and a single exact current page", () => {
    render(<MobileNavigation />);
    const nav = screen.getByRole("navigation", { name: "Điều hướng di động" });
    expect(within(nav).getAllByRole("link")).toHaveLength(4);
    expect(within(nav).getByRole("link", { name: "Tài khoản" })).toHaveAttribute(
      "href",
      "/account",
    );
    fireEvent.click(within(nav).getByRole("button", { name: "Nhắn tiệm" }));
    expect(getChatPanel().open).toBe(true);
    fireEvent.click(within(nav).getByRole("button", { name: "Nhắn tiệm" }));
    expect(getChatPanel().open).toBe(false);
    expect(within(nav).getByRole("link", { name: "Trang chủ" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });
  it("highlights nested routes without marking them as exact pages", () => {
    vi.mocked(usePathname).mockReturnValue("/products/example");
    const { rerender } = render(<MobileNavigation />);
    const product = screen.getByRole("link", { name: "Sản phẩm" });
    expect(product).toHaveClass("font-semibold", "text-primary");
    expect(product).not.toHaveAttribute("aria-current");
    vi.mocked(usePathname).mockReturnValue("/cart");
    rerender(<MobileNavigation />);
    expect(screen.getByRole("link", { name: "Giỏ hàng" })).toHaveAttribute("aria-current", "page");
    expect(product).not.toHaveClass("font-semibold");
  });
  it("keeps the account tab active on the customer's other pages", () => {
    vi.mocked(usePathname).mockReturnValue("/orders/abc");
    render(<MobileNavigation />);
    expect(screen.getByRole("link", { name: "Tài khoản" })).toHaveClass("text-primary");
  });
  it("keeps the links semantic and icons decorative", () => {
    render(<MobileNavigation />);
    const cart = screen.getByRole("link", { name: "Giỏ hàng" });
    expect(cart).toHaveAttribute("href", "/cart");
    expect(cart.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });
});

it("composes one header, main content, footer and mobile navigation", () => {
  render(
    <StorefrontLayout>
      <main id="main-content">Content</main>
    </StorefrontLayout>,
  );
  expect(screen.getAllByRole("banner")).toHaveLength(1);
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(screen.getAllByRole("contentinfo")).toHaveLength(1);
  expect(screen.getByRole("navigation", { name: "Điều hướng di động" })).toBeInTheDocument();
});
