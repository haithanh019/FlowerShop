import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CategoryDetail from "@/features/categories/category-detail";
import CategoryList from "@/features/categories/category-list";
import { useCategories, useCategoryBySlug } from "@/features/categories/use-categories";
import { useProducts } from "@/features/products/use-products";
import { ApiError } from "@/lib/api/api-error";

vi.mock("@/features/categories/use-categories", () => ({
  useCategories: vi.fn(),
  useCategoryBySlug: vi.fn(),
}));

vi.mock("@/features/products/use-products", () => ({
  useProducts: vi.fn(),
}));

const category = {
  id: "8a4aa123-9912-4393-b07c-5fd7de454baa",
  name: "Hoa hồng",
  slug: "hoa-hong",
  description: "Những đóa hoa hồng dành cho dịp đặc biệt.",
  createdAt: "2026-12-01T08:30:00Z",
  updatedAt: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  useProducts.mockReturnValue({ data: undefined });
});

describe("CategoryList", () => {
  it("shows accessible loading feedback and category skeletons", () => {
    useCategories.mockReturnValue({ isPending: true, isError: false, isSuccess: false });
    const { container } = render(<CategoryList />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải danh mục...");
    expect(container.querySelectorAll('[data-testid="category-card-skeleton"]')).toHaveLength(8);
  });

  it("renders real category fields and links to the slug route", () => {
    useCategories.mockReturnValue({
      isPending: false,
      isError: false,
      isSuccess: true,
      data: { items: [category], totalCount: 1 },
    });
    render(<CategoryList />);
    expect(screen.getByRole("heading", { level: 1, name: "Danh mục sản phẩm" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 2, name: "Hoa hồng" })).toBeVisible();
    expect(screen.getByText(category.description)).toBeVisible();
    expect(screen.getByRole("link", { name: "Hoa hồng" })).toHaveAttribute(
      "href",
      "/categories/hoa-hong",
    );
  });

  it("renders an explicit empty state when the backend has no categories", () => {
    useCategories.mockReturnValue({
      isPending: false,
      isError: false,
      isSuccess: true,
      data: { items: [], totalCount: 0 },
    });
    render(<CategoryList />);
    expect(screen.getByText("Chưa có danh mục")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Hoa hồng" })).not.toBeInTheDocument();
  });

  it("shows only the trusted API error and retries on explicit action", () => {
    const refetch = vi.fn();
    const error = new ApiError({ status: 502, code: "BACKEND_UNAVAILABLE" });
    error.message = "private upstream details";
    useCategories.mockReturnValue({
      isPending: false,
      isError: true,
      isSuccess: false,
      error,
      refetch,
      isFetching: false,
    });
    render(<CategoryList />);
    expect(screen.getByRole("alert")).toHaveTextContent("Hệ thống đang gặp sự cố.");
    expect(screen.queryByText(/private upstream/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("moves between server pages without inventing local categories", () => {
    useCategories.mockReturnValue({
      isPending: false,
      isError: false,
      isSuccess: true,
      data: { items: [category], totalCount: 21 },
      isFetching: false,
    });
    render(<CategoryList />);
    expect(screen.getByText("Trang 1 / 2")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Trang tiếp theo" }));
    expect(useCategories).toHaveBeenLastCalledWith({ page: 2, pageSize: 20 });
  });
});

describe("CategoryDetail", () => {
  it("renders the category breadcrumb, description and its own product grid", () => {
    useCategoryBySlug.mockReturnValue({ isPending: false, isError: false, data: category });
    useProducts.mockReturnValue({
      isPending: false,
      isError: false,
      data: { items: [], totalCount: 0 },
    });
    render(<CategoryDetail slug="hoa-hong" />);
    expect(useCategoryBySlug).toHaveBeenCalledWith("hoa-hong", undefined);
    expect(screen.getByRole("heading", { level: 1, name: "Hoa hồng" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "Đường dẫn" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Sản phẩm thuộc danh mục" })).toBeVisible();
    expect(useProducts).toHaveBeenCalledWith({ categoryId: category.id });
    expect(screen.getByText("Chưa có sản phẩm")).toBeVisible();
  });

  it("offers a safe route back when a slug does not exist", () => {
    useCategoryBySlug.mockReturnValue({ isPending: false, isError: false, data: null });
    render(<CategoryDetail slug="khong-ton-tai" />);
    expect(screen.getByText("Không tìm thấy danh mục")).toBeVisible();
    expect(screen.getByRole("link", { name: "Quay lại danh mục" })).toHaveAttribute(
      "href",
      "/categories",
    );
  });
});
