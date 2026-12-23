import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import AdminLayout from "@/app/admin/layout";
import AdminDashboardPage from "@/app/admin/page";
import AdminBottomBar from "@/components/layouts/admin-bottom-bar";
import AdminHeader from "@/components/layouts/admin-header";
import AdminSidebar from "@/components/layouts/admin-sidebar";
import { ADMIN_LINKS } from "@/constants/admin-navigation";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("@/lib/auth/server-route-guard", () => ({ requireRouteRole: vi.fn(async () => {}) }));
// Reads live numbers; see admin-overview.test.jsx.
vi.mock("@/features/admin-dashboard/admin-overview", () => ({ default: () => null }));

beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue("/admin");
});

describe("admin layout", () => {
  it("provides a store exit and skip target", () => {
    render(<AdminHeader />);
    expect(screen.getByRole("link", { name: "Về cửa hàng" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Đến nội dung quản trị" })).toHaveAttribute(
      "href",
      "#admin-main-content",
    );
  });
  it("renders the six desktop destinations", () => {
    render(<AdminSidebar />);
    const nav = screen.getByRole("navigation", { name: "Điều hướng quản trị", exact: true });
    for (const { href, label } of ADMIN_LINKS) {
      expect(within(nav).getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
  });
  it("marks the exact feature as current and not the dashboard", () => {
    vi.mocked(usePathname).mockReturnValue("/admin/products");
    render(<AdminSidebar />);
    const nav = screen.getByRole("navigation", { name: "Điều hướng quản trị", exact: true });
    expect(within(nav).getByRole("link", { name: "Sản phẩm" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: "Tổng quan" })).not.toHaveAttribute(
      "aria-current",
    );
  });
  it("highlights nested feature paths without claiming an exact page match", () => {
    vi.mocked(usePathname).mockReturnValue("/admin/products/abc");
    render(<AdminSidebar />);
    const nav = screen.getByRole("navigation", { name: "Điều hướng quản trị", exact: true });
    const product = within(nav).getByRole("link", { name: "Sản phẩm" });
    expect(product).toHaveClass("bg-primary");
    expect(product).not.toHaveAttribute("aria-current");
  });
  it("keeps the daily work in the phone bar and closes the rest again", () => {
    vi.mocked(usePathname).mockReturnValue("/admin/vouchers");
    render(<AdminBottomBar />);
    const nav = within(screen.getByRole("navigation", { name: "Điều hướng quản trị di động" }));
    expect(nav.getByRole("link", { name: "Đơn hàng" })).toHaveAttribute("href", "/admin/orders");
    const summary = nav.getByText("Thêm");
    expect(summary).toHaveClass("text-primary");
    const disclosure = summary.closest("details");
    disclosure.open = true;
    fireEvent.keyDown(summary, { key: "Escape" });
    expect(disclosure).not.toHaveAttribute("open");
    expect(summary).toHaveFocus();
    disclosure.open = true;
    const link = within(disclosure).getByText("Danh mục");
    // Prevent actual browser navigation in jsdom; retain the component click handler.
    link.addEventListener("click", (event) => event.preventDefault(), { once: true });
    fireEvent.click(link);
    expect(disclosure).not.toHaveAttribute("open");
  });
  it("renders a single main landmark", async () => {
    const dashboard = await AdminDashboardPage({ searchParams: Promise.resolve({}) });
    render(<AdminLayout>{dashboard}</AdminLayout>);
    expect(screen.getByRole("main")).toHaveAttribute("id", "admin-main-content");
    expect(screen.getByRole("heading", { level: 1, name: "Tổng quan quản trị" })).toBeVisible();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });
});
