import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useCategories } from "@/features/categories/use-categories";
import ProductFilters from "@/features/products/product-filters";
import { useProducts } from "@/features/products/use-products";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/features/categories/use-categories", () => ({ useCategories: vi.fn() }));
vi.mock("@/features/products/use-products", () => ({ useProducts: vi.fn() }));

const category = { id: "8a4aa123-9912-4393-b07c-5fd7de454baa", name: "Hoa hồng" };
const empty = { id: "8a4aa123-9912-4393-b07c-5fd7de454bab", name: "Danh mục trống" };
const loaded = {
  isSuccess: true,
  isError: false,
  data: { items: [category, empty], totalCount: 2 },
};
const link = (name) => screen.getByRole("link", { name });

beforeEach(() => {
  push.mockReset();
  useCategories.mockReset();
  useCategories.mockReturnValue(loaded);
  useProducts.mockImplementation(({ categoryId }) => ({
    data: { items: categoryId === category.id ? [{}] : [] },
  }));
});

it("applies one tap to the URL, keeps the other choices and resets the page", () => {
  render(<ProductFilters criteria={{ search: "lan", sort: "price-desc", page: 4 }} />);
  expect(link("Hoa hồng")).toHaveAttribute(
    "href",
    `/products?q=lan&categoryId=${category.id}&sort=price-desc`,
  );
  expect(link(/^300\.000.*500\.000/)).toHaveAttribute(
    "href",
    "/products?q=lan&minPrice=300000&maxPrice=500000&sort=price-desc",
  );
  expect(link("Còn hàng")).toHaveAttribute("href", "/products?q=lan&inStock=true&sort=price-desc");
  expect(link("Tất cả")).toHaveAttribute("aria-current", "true");
  expect(screen.queryByText("Xóa bộ lọc")).not.toBeInTheDocument();
});

it("marks the chosen filters, counts them and takes one back with a second tap", () => {
  render(<ProductFilters criteria={{ search: "lan", maxPrice: "300000", inStock: true }} />);
  const toggle = screen.getByRole("button", { name: "Bộ lọc 2" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  const range = link(/^Dưới 300\.000/);
  expect(range).toHaveAttribute("aria-current", "true");
  expect(range).toHaveAttribute("href", "/products?q=lan&inStock=true");
  expect(link("Còn hàng")).toHaveAttribute("href", "/products?q=lan&maxPrice=300000");
  expect(link("Xóa bộ lọc")).toHaveAttribute("href", "/products?q=lan");
});

it("leaves out categories without products and keeps the chosen one", () => {
  const view = render(<ProductFilters criteria={{}} />);
  expect(link("Hoa hồng")).toBeInTheDocument();
  expect(screen.queryByText("Danh mục trống")).not.toBeInTheDocument();
  view.rerender(<ProductFilters criteria={{ categoryId: empty.id }} />);
  expect(link("Danh mục trống")).toHaveAttribute("aria-current", "true");
  useCategories.mockReturnValue({ isSuccess: false, isError: false });
  view.rerender(<ProductFilters criteria={{ categoryId: empty.id }} />);
  expect(link("Danh mục đã chọn")).toHaveAttribute("aria-current", "true");
});

it("applies a price range of one's own and follows the URL", async () => {
  const view = render(<ProductFilters criteria={{ inStock: true }} />);
  fireEvent.change(screen.getByLabelText("Giá từ (₫)"), { target: { value: "150000" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  await waitFor(() => {
    expect(push).toHaveBeenCalledWith("/products?inStock=true&minPrice=150000", { scroll: false });
  });
  view.rerender(<ProductFilters criteria={{ minPrice: "500", maxPrice: "900" }} />);
  expect(screen.getByLabelText("Giá từ (₫)")).toHaveValue("500");
  view.rerender(<ProductFilters criteria={{}} />);
  expect(screen.getByLabelText("Giá từ (₫)")).toHaveValue("");
});

it("blocks an inverted price range with an accessible error", async () => {
  render(<ProductFilters criteria={{ minPrice: "500", maxPrice: "900" }} />);
  fireEvent.change(screen.getByLabelText("Giá đến (₫)"), { target: { value: "100" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Giá đến phải lớn hơn");
  expect(screen.getByLabelText("Giá đến (₫)")).toHaveAttribute("aria-invalid", "true");
  expect(push).not.toHaveBeenCalled();
});

it("says when categories are unavailable and leads to the ones not listed", () => {
  useCategories.mockReturnValue({ isSuccess: false, isError: true });
  const view = render(<ProductFilters criteria={{}} />);
  expect(screen.getByText("Không tải được danh mục.")).toBeInTheDocument();
  useCategories.mockReturnValue({ ...loaded, data: { items: [category], totalCount: 30 } });
  view.rerender(<ProductFilters criteria={{}} />);
  expect(link("Danh mục khác")).toHaveAttribute("href", "/categories");
});

it("changes the order, keeps the filters and starts at the first page", () => {
  render(
    <ProductFilters criteria={{ search: "lan", minPrice: "500", sort: "price-asc", page: 3 }} />,
  );
  const sort = screen.getByRole("combobox", { name: "Sắp xếp sản phẩm" });
  expect(sort).toHaveDisplayValue("Giá thấp đến cao");
  fireEvent.change(sort, { target: { value: "rating-desc" } });
  expect(push).toHaveBeenLastCalledWith("/products?q=lan&minPrice=500&sort=rating-desc", {
    scroll: false,
  });
  fireEvent.change(sort, { target: { value: "newest" } });
  expect(push).toHaveBeenLastCalledWith("/products?q=lan&minPrice=500", { scroll: false });
});
