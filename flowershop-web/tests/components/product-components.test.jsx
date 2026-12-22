import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProductCard from "@/features/products/product-card";
import ProductGrid from "@/features/products/product-grid";
import { createQueryClient } from "@/lib/query/query-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const categoryId = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const product = {
  id: "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a",
  name: "Bó hồng đỏ",
  slug: "bo-hong-do",
  description: null,
  price: 450000,
  categoryId,
  isInStock: true,
  createdAt: "2026-12-01T08:30:00Z",
  averageRating: 4.67,
  reviewCount: 3,
};
const dto = {
  Id: product.id,
  Name: product.name,
  Slug: product.slug,
  Description: null,
  Price: product.price,
  CategoryId: categoryId,
  IsInStock: true,
  CreatedAt: product.createdAt,
  AverageRating: product.averageRating,
  ReviewCount: product.reviewCount,
};
const fetchMock = vi.fn();

function renderCard(props) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <ProductCard product={product} {...props} />
    </QueryClientProvider>,
  );
}

function renderGrid(props) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <ProductGrid basePath="/products" {...props} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ProductCard", () => {
  it("renders name, VND price and rating and links to its detail page", () => {
    renderCard();
    expect(screen.getByRole("heading", { level: 2, name: "Bó hồng đỏ" })).toBeVisible();
    expect(screen.getByText(/450\.000\s*₫/)).toBeVisible();
    expect(screen.getByText(/4,67\/5 \(3 đánh giá\)/)).toBeVisible();
    expect(screen.queryByText("Hết hàng")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bó hồng đỏ" })).toHaveAttribute(
      "href",
      "/products/bo-hong-do",
    );
  });

  it("loads the main photo only when the card is about to be seen", async () => {
    let show;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback) {
          show = (isIntersecting) => callback([{ isIntersecting }]);
        }
        observe() {}
        disconnect() {}
      },
    );
    const image = (number) => ({
      id: `65000000-0000-4000-8000-00000000000${number}`,
      imageUrl: `https://images.example.test/${number}.png`,
      isPrimary: number === 2,
    });
    fetchMock.mockResolvedValue(Response.json([image(1), image(2)]));
    const { container } = renderCard();
    act(() => show(false));
    expect(fetchMock).not.toHaveBeenCalled();
    act(() => show(true));
    await waitFor(() =>
      expect(container.querySelector("img")).toHaveAttribute("src", image(2).imageUrl),
    );
    fireEvent.error(container.querySelector("img"));
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("marks only out-of-stock products and leaves out a missing rating", () => {
    renderCard({
      product: { ...product, averageRating: null, reviewCount: 0, isInStock: false },
      headingLevel: "h3",
    });
    expect(screen.getByRole("heading", { level: 3, name: "Bó hồng đỏ" })).toBeVisible();
    expect(screen.queryByText(/đánh giá/)).not.toBeInTheDocument();
    expect(screen.getByText("Hết hàng")).toBeVisible();
  });
});

describe("ProductGrid", () => {
  it("announces loading and then renders products from the public BFF", async () => {
    fetchMock.mockResolvedValue(Response.json({ value: [dto], "@odata.count": 21 }));
    renderGrid();
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải sản phẩm...");
    const list = await screen.findByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Hiển thị 1–1 trên 21 sản phẩm")).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    const url = new URL(fetchMock.mock.calls[0][0], "http://localhost");
    expect(url.pathname).toBe("/api/bff/products.list");
    expect(url.searchParams.has("$filter")).toBe(false);
  });

  it("requests only the selected category", async () => {
    fetchMock.mockResolvedValue(Response.json({ value: [dto], "@odata.count": 1 }));
    renderGrid({ categoryId, headingLevel: "h3" });
    expect(await screen.findByRole("heading", { level: 3, name: "Bó hồng đỏ" })).toBeVisible();
    const url = new URL(fetchMock.mock.calls[0][0], "http://localhost");
    expect(url.searchParams.get("$filter")).toBe(`CategoryId eq ${categoryId}`);
  });

  it("links to neighbouring pages and keeps the other criteria", async () => {
    fetchMock.mockResolvedValue(Response.json({ value: [dto], "@odata.count": 41 }));
    renderGrid({ criteria: { search: "lan", sort: "price-asc", page: 2 } });
    expect(await screen.findByText("Trang 2 / 3")).toBeVisible();
    expect(screen.getByText("Hiển thị 21–21 trên 41 sản phẩm")).toBeVisible();
    expect(screen.getByRole("link", { name: "Trang trước" })).toHaveAttribute(
      "href",
      "/products?q=lan&sort=price-asc",
    );
    expect(screen.getByRole("link", { name: "Trang tiếp theo" })).toHaveAttribute(
      "href",
      "/products?q=lan&sort=price-asc&page=3",
    );
    const url = new URL(fetchMock.mock.calls[0][0], "http://localhost");
    expect(url.searchParams.get("$skip")).toBe("20");
  });

  it("offers the first page when the requested page no longer exists", async () => {
    fetchMock.mockResolvedValue(Response.json({ value: [], "@odata.count": 3 }));
    renderGrid({ basePath: "/categories/hoa-hong", criteria: { page: 9 }, categoryId });
    expect(await screen.findByRole("link", { name: "Về trang đầu" })).toHaveAttribute(
      "href",
      "/categories/hoa-hong",
    );
  });

  it("searches by product name and explains an empty result", async () => {
    fetchMock.mockResolvedValue(Response.json({ value: [], "@odata.count": 0 }));
    renderGrid({ criteria: { search: "o'hara" } });
    expect(await screen.findByText("Không tìm thấy sản phẩm phù hợp")).toBeVisible();
    expect(screen.queryByText("Chưa có sản phẩm")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Bỏ bộ lọc" })).not.toBeInTheDocument();
    const url = new URL(fetchMock.mock.calls[0][0], "http://localhost");
    expect(url.searchParams.get("$filter")).toBe("contains(Name,'o''hara')");
  });

  it("suggests other products and the way out of the filters when nothing matches", async () => {
    fetchMock.mockImplementation(async (path) =>
      Response.json(
        path.includes("orderby=AverageRating")
          ? { value: [dto], "@odata.count": 1 }
          : { value: [], "@odata.count": 0 },
      ),
    );
    renderGrid({ criteria: { search: "lan", inStock: true } });
    expect(await screen.findByRole("link", { name: "Bỏ bộ lọc" })).toHaveAttribute(
      "href",
      "/products?q=lan",
    );
    expect(await screen.findByRole("region", { name: "Có thể bạn sẽ thích" })).toBeVisible();
  });

  it("renders an empty state when there are no products", async () => {
    fetchMock.mockResolvedValue(Response.json({ value: [], "@odata.count": 0 }));
    renderGrid();
    expect(await screen.findByText("Chưa có sản phẩm")).toBeVisible();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("shows a safe error and retries only on explicit action", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ status: 502, code: "BACKEND_UNAVAILABLE" }, { status: 502 }),
    );
    fetchMock.mockResolvedValueOnce(Response.json({ value: [dto], "@odata.count": 1 }));
    renderGrid();
    expect(await screen.findByRole("alert")).toHaveTextContent("Hệ thống đang gặp sự cố.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("heading", { name: "Bó hồng đỏ" })).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
