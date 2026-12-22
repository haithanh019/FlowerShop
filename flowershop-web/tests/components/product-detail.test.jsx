import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProductDetail from "@/features/products/product-detail";
import { createQueryClient } from "@/lib/query/query-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const id = "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a";
const categoryId = "8a4aa123-9912-4393-b07c-5fd7de454baa";
const product = {
  Id: id,
  Name: "Bó hồng đỏ",
  Slug: "bo-hong-do",
  Description: "Mười hai đóa hồng.",
  Price: 450000,
  CategoryId: categoryId,
  IsInStock: true,
  CreatedAt: "2026-12-01T08:30:00Z",
  AverageRating: 4.5,
  ReviewCount: 2,
};
const category = {
  Id: categoryId,
  Name: "Hoa hồng",
  Slug: "hoa-hong",
  Description: null,
  CreatedAt: "2026-12-01T08:30:00Z",
  UpdatedAt: null,
};
let responses;

beforeEach(() => {
  responses = {
    "/api/bff/products.list": () => Response.json({ value: [product], "@odata.count": 1 }),
    [`/api/bff/products.detail/${id}`]: () => Response.json(product),
    [`/api/bff/categories.detail/${categoryId}`]: () => Response.json(category),
    [`/api/bff/products.images/${id}`]: () => Response.json([]),
    [`/api/bff/products.reviewSummary/${id}`]: () =>
      Response.json({
        productId: id,
        averageRating: 4.5,
        reviewCount: 2,
        oneStarCount: 0,
        twoStarCount: 0,
        threeStarCount: 0,
        fourStarCount: 1,
        fiveStarCount: 1,
      }),
    [`/api/bff/products.reviews/${id}`]: () =>
      Response.json({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0 }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path) => responses[new URL(path, "http://localhost").pathname]()),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderDetail() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <ProductDetail slug="bo-hong-do" />
    </QueryClientProvider>,
  );
}

it("loads a product and links back to its list and category", async () => {
  renderDetail();
  expect(screen.getByRole("status")).toHaveTextContent("Đang tải thông tin sản phẩm...");
  expect(await screen.findByRole("heading", { level: 1, name: "Bó hồng đỏ" })).toBeVisible();
  expect(screen.getByText(/450\.000\s*₫/)).toBeVisible();
  expect(screen.getByText(/4,5\/5 \(2 đánh giá\)/)).toBeVisible();
  expect(screen.getByText("Còn hàng")).toBeVisible();
  expect(screen.getByText("Mười hai đóa hồng.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Sản phẩm" })).toHaveAttribute("href", "/products");
  expect(await screen.findByRole("link", { name: "Hoa hồng" })).toHaveAttribute(
    "href",
    "/categories/hoa-hong",
  );
});

it("offers other flowers of the category but not the product itself", async () => {
  const other = { ...product, Id: categoryId, Name: "Bó hồng trắng", Slug: "bo-hong-trang" };
  const list = { value: [product, other], "@odata.count": 2 };
  responses["/api/bff/products.list"] = () => Response.json(list);
  renderDetail();
  const related = await screen.findByRole("region", { name: "Sản phẩm cùng danh mục" });
  expect(within(related).getAllByRole("listitem")).toHaveLength(1);
  expect(within(related).getByRole("link", { name: "Bó hồng trắng" })).toHaveAttribute(
    "href",
    "/products/bo-hong-trang",
  );
});

it("keeps the product visible when its category cannot be loaded", async () => {
  responses[`/api/bff/products.detail/${id}`] = () =>
    Response.json({ ...product, Description: null });
  responses[`/api/bff/categories.detail/${categoryId}`] = () =>
    Response.json({ status: 404, code: "RESOURCE_NOT_FOUND" }, { status: 404 });
  renderDetail();
  expect(await screen.findByRole("heading", { level: 1, name: "Bó hồng đỏ" })).toBeVisible();
  expect(screen.getByText("Sản phẩm chưa có mô tả.")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.queryByText(/Danh mục:/)).not.toBeInTheDocument();
});

it("explains an unknown product", async () => {
  responses["/api/bff/products.list"] = () => Response.json({ value: [], "@odata.count": 0 });
  renderDetail();
  expect(await screen.findByText("Không tìm thấy sản phẩm")).toBeVisible();
  expect(screen.getByRole("link", { name: "Xem tất cả sản phẩm" })).toHaveAttribute(
    "href",
    "/products",
  );
});

it("shows a safe error and recovers after an explicit retry", async () => {
  const list = responses["/api/bff/products.list"];
  responses["/api/bff/products.list"] = () =>
    Response.json({ status: 502, code: "BACKEND_UNAVAILABLE" }, { status: 502 });
  renderDetail();
  expect(await screen.findByRole("alert")).toHaveTextContent("Hệ thống đang gặp sự cố.");
  responses["/api/bff/products.list"] = list;
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Bó hồng đỏ" })).toBeVisible();
});
