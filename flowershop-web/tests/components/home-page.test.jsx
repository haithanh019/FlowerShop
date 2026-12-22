import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(storefront)/page";
import { createQueryClient } from "@/lib/query/query-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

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
  it("renders the storefront heading", () => {
    show();

    expect(
      screen.getByRole("heading", { level: 1, name: "Trao hoa, gửi yêu thương" }),
    ).toBeVisible();
  });
});

it("leads from the banner and the suggestions to the products", () => {
  show();
  for (const [name, href] of [
    ["Chọn quà ngay", "/products"],
    ["Xem thêm sản phẩm", "/products?inStock=true"],
  ]) {
    expect(screen.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }
});

it("fills the sides with a birthday banner and a free delivery banner", () => {
  show();
  expect(screen.getByRole("link", { name: /^Quà sinh nhật/ })).toHaveAttribute(
    "href",
    "/products?q=sinh+nh%E1%BA%ADt",
  );
  const delivery = screen.getByRole("link", { name: /^Miễn phí giao/ });
  expect(delivery).toHaveAttribute("href", "/products");
  expect(delivery).toHaveTextContent(/1\.000\.000/);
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
  expect(await screen.findByRole("region", { name: "Danh mục sản phẩm" })).toBeVisible();
  expect(await screen.findByRole("link", { name: "Hoa hồng" })).toHaveAttribute(
    "href",
    "/categories/danh-muc-1",
  );
  expect(screen.queryByRole("link", { name: "Hoa lan" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Tất cả" })).toHaveAttribute("href", "/categories");
});

it("suggests flowers in stock in the chosen order and leaves unrated ones out of the top list", async () => {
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
  show();
  expect(await screen.findByRole("link", { name: "Bó hồng đỏ" })).toHaveAttribute(
    "href",
    "/products/bo-hong-do",
  );
  expect(screen.queryByRole("region", { name: "Khách khen nhiều" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Giá tốt" }));
  expect(screen.getByRole("button", { name: "Giá tốt" })).toHaveAttribute("aria-pressed", "true");
  await waitFor(() => {
    const queries = fetch.mock.calls.map(([url]) => new URL(url, "http://localhost").searchParams);
    const query = queries.find((entry) => entry.get("$orderby")?.startsWith("Price asc"));
    expect(query?.get("$filter")).toBe("IsInStock eq true");
  });
  const more = new URL(screen.getByRole("link", { name: "Xem thêm sản phẩm" }).href);
  expect(more.pathname).toBe("/products");
  expect(more.searchParams.get("sort")).toBe("price-asc");
});

it("leaves the suggestions out when nothing is for sale", async () => {
  show();
  expect(screen.getByRole("region", { name: "Gợi ý hôm nay" })).toBeVisible();
  await waitFor(() =>
    expect(screen.queryByRole("region", { name: "Gợi ý hôm nay" })).not.toBeInTheDocument(),
  );
});

it("offers a retry when the suggestions cannot be read", async () => {
  fetch.mockImplementation(async () => Response.json({ title: "x" }, { status: 400 }));
  show();
  expect(await screen.findByRole("button", { name: "Thử lại" })).toBeVisible();
});
