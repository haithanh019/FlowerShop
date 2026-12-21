import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useCategories } from "@/features/categories/use-categories";
import ProductFilters from "@/features/products/product-filters";
import ProductSort from "@/features/products/product-sort";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/features/categories/use-categories", () => ({ useCategories: vi.fn() }));

const category = { id: "8a4aa123-9912-4393-b07c-5fd7de454baa", name: "Hoa hồng" };
const loaded = { isSuccess: true, isError: false, data: { items: [category], totalCount: 1 } };

beforeEach(() => {
  push.mockReset();
  useCategories.mockReset();
  useCategories.mockReturnValue(loaded);
});

it("applies filters to the URL, keeps the keyword and resets the page", async () => {
  render(<ProductFilters criteria={{ search: "lan", sort: "price-desc", page: 4 }} />);
  const toggle = screen.getByRole("button", { name: "Bộ lọc" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  fireEvent.change(screen.getByLabelText("Danh mục"), { target: { value: category.id } });
  fireEvent.change(screen.getByLabelText("Giá từ (₫)"), { target: { value: "100000" } });
  fireEvent.click(screen.getByLabelText("Chỉ hiện sản phẩm còn hàng"));
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  await waitFor(() => {
    expect(push).toHaveBeenCalledWith(
      `/products?q=lan&categoryId=${category.id}&minPrice=100000&inStock=true&sort=price-desc`,
    );
  });
});

it("blocks an inverted price range with an accessible error", async () => {
  render(<ProductFilters criteria={{ minPrice: "500", maxPrice: "900" }} />);
  fireEvent.change(screen.getByLabelText("Giá đến (₫)"), { target: { value: "100" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Giá đến phải lớn hơn");
  expect(screen.getByLabelText("Giá đến (₫)")).toHaveAttribute("aria-invalid", "true");
  expect(push).not.toHaveBeenCalled();
});

it("keeps the selected category before and after categories load", () => {
  useCategories.mockReturnValue({ isSuccess: false, isError: false });
  const view = render(<ProductFilters criteria={{ categoryId: category.id }} />);
  expect(screen.getByLabelText("Danh mục")).toHaveDisplayValue("Danh mục đã chọn");
  useCategories.mockReturnValue(loaded);
  view.rerender(<ProductFilters criteria={{ categoryId: category.id }} />);
  expect(screen.getByLabelText("Danh mục")).toHaveDisplayValue("Hoa hồng");
});

it("follows URL changes and offers a reset only for active filters", () => {
  const view = render(<ProductFilters criteria={{ search: "lan", minPrice: "500" }} />);
  expect(screen.getByRole("link", { name: "Xóa bộ lọc" })).toHaveAttribute(
    "href",
    "/products?q=lan",
  );
  view.rerender(<ProductFilters criteria={{ search: "lan" }} />);
  expect(screen.getByLabelText("Giá từ (₫)")).toHaveValue("");
  expect(screen.queryByText("Xóa bộ lọc")).not.toBeInTheDocument();
});

it("says when categories are unavailable or incomplete", () => {
  useCategories.mockReturnValue({ isSuccess: false, isError: true });
  const view = render(<ProductFilters criteria={{}} />);
  expect(screen.getByText("Không tải được danh mục.")).toBeInTheDocument();
  useCategories.mockReturnValue({ ...loaded, data: { items: [category], totalCount: 30 } });
  view.rerender(<ProductFilters criteria={{}} />);
  expect(screen.getByText("Chỉ hiện 1 danh mục đầu tiên.")).toBeInTheDocument();
});

it("changes the order through links that keep the filters and start at the first page", () => {
  render(<ProductSort criteria={{ search: "lan", minPrice: "500", sort: "price-asc", page: 3 }} />);
  expect(screen.getByRole("link", { name: "Giá thấp đến cao" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  expect(screen.getByRole("link", { name: "Đánh giá cao" })).toHaveAttribute(
    "href",
    "/products?q=lan&minPrice=500&sort=rating-desc",
  );
  const newest = screen.getByRole("link", { name: "Mới nhất" });
  expect(newest).toHaveAttribute("href", "/products?q=lan&minPrice=500");
  expect(newest).not.toHaveAttribute("aria-current");
});
