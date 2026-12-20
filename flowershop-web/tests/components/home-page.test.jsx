import { render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(storefront)/page";
import { createQueryClient } from "@/lib/query/query-client";

let items;

beforeEach(() => {
  items = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ value: items, "@odata.count": items.length })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <HomePage />
    </QueryClientProvider>,
  );
}

describe("HomePage", () => {
  it("renders the storefront heading and description", () => {
    show();

    expect(screen.getByRole("heading", { level: 1, name: "FlowerShop" })).toBeVisible();
    expect(screen.getByText("Cửa hàng hoa trực tuyến.")).toBeVisible();
  });
});

it("provides the existing catalog and support destinations", () => {
  show();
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
  show();
  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("region", { name: "Tìm bó hoa phù hợp" })).toBeVisible();
});

it("does not render development previews or treat decorative artwork as a product", () => {
  const { container } = show();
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

it("shows the newest products in stock and leaves the section out without them", async () => {
  items = [
    {
      Id: "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a",
      Name: "Bó hồng đỏ",
      Slug: "bo-hong-do",
      Description: null,
      Price: 450000,
      CategoryId: "8a4aa123-9912-4393-b07c-5fd7de454baa",
      IsInStock: true,
      CreatedAt: "2026-12-01T08:30:00Z",
      AverageRating: null,
      ReviewCount: 0,
    },
  ];
  const { unmount } = show();
  expect(await screen.findByRole("link", { name: "Bó hồng đỏ" })).toHaveAttribute(
    "href",
    "/products/bo-hong-do",
  );
  const query = new URL(fetch.mock.calls[0][0], "http://localhost").searchParams;
  expect(query.get("$top")).toBe("4");
  expect(query.get("$filter")).toBe("IsInStock eq true");
  unmount();
  items = [];
  show();
  expect(screen.getByRole("heading", { name: "Hoa mới về" })).toBeVisible();
  await waitFor(() =>
    expect(screen.queryByRole("heading", { name: "Hoa mới về" })).not.toBeInTheDocument(),
  );
});
