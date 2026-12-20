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

    expect(
      screen.getByRole("heading", { level: 1, name: "Trao hoa, gửi yêu thương" }),
    ).toBeVisible();
    expect(screen.getByText("Cửa hàng hoa trực tuyến", { exact: true })).toBeVisible();
  });
});

it("provides the existing catalog and support destinations", () => {
  show();
  for (const [name, href] of [
    ["Chọn hoa ngay", "/products"],
    ["Xem danh mục", "/categories"],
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
  expect(container.querySelector('img[src*="home-hero.jpg"]')).toHaveAttribute("alt", "");
});

it("shows each category with its newest flower and leaves out empty ones", async () => {
  const category = (number, name) => ({
    Id: `8a4aa123-9912-4393-b07c-5fd7de45400${number}`,
    Name: name,
    Slug: `danh-muc-${number}`,
    Description: null,
    CreatedAt: "2026-12-01T08:30:00Z",
    UpdatedAt: null,
  });
  const rose = category(1, "Hoa hồng");
  fetch.mockImplementation(async (path) => {
    const url = new URL(path, "http://localhost");
    if (url.pathname.endsWith("categories.list")) {
      return Response.json({ value: [rose, category(2, "Hoa lan")], "@odata.count": 2 });
    }
    const found = url.searchParams.get("$filter") === `CategoryId eq ${rose.Id}`;
    const value = found
      ? [
          {
            Id: "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a",
            Name: "Bó hồng đỏ",
            Slug: "bo-hong-do",
            Description: null,
            Price: 450000,
            CategoryId: rose.Id,
            IsInStock: true,
            CreatedAt: "2026-12-01T08:30:00Z",
            AverageRating: null,
            ReviewCount: 0,
          },
        ]
      : [];
    return Response.json({ value, "@odata.count": value.length });
  });
  show();
  expect(await screen.findByRole("region", { name: "Tìm bó hoa phù hợp" })).toBeVisible();
  expect(await screen.findByRole("link", { name: "Hoa hồng" })).toHaveAttribute(
    "href",
    "/categories/danh-muc-1",
  );
  expect(screen.queryByRole("link", { name: "Hoa lan" })).not.toBeInTheDocument();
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
  const path = fetch.mock.calls.map(([url]) => url).find((url) => url.includes("products.list"));
  const query = new URL(path, "http://localhost").searchParams;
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
