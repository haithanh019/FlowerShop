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

it("provides the existing catalog and support destinations", () => {
  render(<HomePage />);
  for (const [name, href] of [
    ["Khám phá sản phẩm", "/products"],
    ["Xem danh mục", "/categories"],
    ["Duyệt danh mục", "/categories"],
    ["Xem sản phẩm", "/products"],
    ["Xem thông tin hỗ trợ", "/support"],
  ]) {
    expect(screen.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }
});

it("retains a single named main heading and skip target", () => {
  render(<HomePage />);
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("region", { name: "Tìm bó hoa phù hợp" })).toBeVisible();
});

it("does not render development previews or treat decorative artwork as a product", () => {
  const { container } = render(<HomePage />);
  for (const name of [
    "Mẫu thành phần giao diện",
    "Mẫu phản hồi giao diện",
    "Mẫu trạng thái dữ liệu",
  ]) {
    expect(screen.queryByRole("region", { name })).not.toBeInTheDocument();
  }
  const art = container.querySelector('img[src="/images/home-bouquet.svg"]');
  expect(art).toHaveAttribute("alt", "");
  expect(art).toHaveAttribute("width", "720");
  expect(art).toHaveAttribute("height", "600");
});
