import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProductReviews from "@/features/reviews/product-reviews";
import {
  getProductReviewsQueryOptions,
  mapReviewPage,
  mapReviewSummary,
} from "@/features/reviews/review-service";
import { createQueryClient } from "@/lib/query/query-client";

const productId = "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a";
const summary = {
  productId,
  averageRating: 4.5,
  reviewCount: 12,
  oneStarCount: 0,
  twoStarCount: 0,
  threeStarCount: 2,
  fourStarCount: 2,
  fiveStarCount: 8,
};
const review = (number, overrides = {}) => ({
  reviewId: `${String(number).padStart(8, "0")}-0000-4000-8000-000000000004`,
  rating: 5,
  comment: `Nhận xét ${number}`,
  reviewerLabel: "Customer",
  createdAtUtc: "2026-12-01T08:30:00Z",
  updatedAtUtc: null,
  ...overrides,
});
const reviewPage = (items, page = 1, totalPages = 1) => ({
  items,
  page,
  pageSize: 10,
  totalCount: items.length,
  totalPages,
});
const unavailable = () =>
  Response.json({ status: 502, code: "BACKEND_UNAVAILABLE" }, { status: 502 });
let getSummary;
let getPage;

beforeEach(() => {
  getSummary = () => Response.json(summary);
  getPage = () => Response.json(reviewPage([review(1)]));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path) => {
      const url = new URL(path, "http://localhost");
      return url.pathname === `/api/bff/products.reviewSummary/${productId}`
        ? getSummary()
        : getPage(url.searchParams);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderReviews() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <ProductReviews productId={productId} />
    </QueryClientProvider>,
  );
}

it("shows the summary and each review in Vietnamese", async () => {
  getPage = () =>
    Response.json(
      reviewPage([
        review(1, { rating: 4, updatedAtUtc: "2026-12-02T08:30:00.1234567Z" }),
        review(2, { comment: null }),
      ]),
    );
  renderReviews();
  expect(await screen.findByText("12 đánh giá")).toBeVisible();
  expect(screen.getByText("4,5")).toBeVisible();
  expect(screen.getByRole("button", { name: "1 sao: 0 đánh giá" })).toBeDisabled();
  const items = within(
    await screen.findByRole("list", { name: "Danh sách đánh giá" }),
  ).getAllByRole("listitem");
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent("Khách hàng");
  expect(items[0]).toHaveTextContent("4/5 sao");
  expect(items[0]).toHaveTextContent("Nhận xét 1");
  expect(items[0]).toHaveTextContent("Đã chỉnh sửa");
  expect(items[1]).not.toHaveTextContent("Đã chỉnh sửa");
  expect(screen.queryByText("Customer")).not.toBeInTheDocument();
});

it("filters by stars, pages the list and returns to page 1 on a new filter", async () => {
  getPage = (params) => {
    const page = Number(params.get("page"));
    const rating = Number(params.get("rating") ?? 5);
    return Response.json(reviewPage([review(page, { rating })], page, 2));
  };
  renderReviews();
  fireEvent.click(await screen.findByRole("button", { name: "Trang tiếp theo" }));
  expect(await screen.findByText("Nhận xét 2")).toBeVisible();
  expect(screen.getByText("Trang 2 / 2")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Tất cả đánh giá" })).toHaveFocus();
  const three = screen.getByRole("button", { name: "3 sao: 2 đánh giá" });
  fireEvent.click(three);
  expect(await screen.findByText("3/5 sao")).toBeInTheDocument();
  expect(three).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("heading", { name: "Đánh giá 3 sao" })).toBeVisible();
  expect(screen.getByText("Trang 1 / 2")).toBeVisible();
  fireEvent.click(three);
  expect(screen.getByRole("heading", { name: "Tất cả đánh giá" })).toBeVisible();
});

it("shows one empty state when nobody has reviewed the product", async () => {
  getSummary = () =>
    Response.json({
      ...summary,
      averageRating: null,
      reviewCount: 0,
      threeStarCount: 0,
      fourStarCount: 0,
      fiveStarCount: 0,
    });
  getPage = () => Response.json(reviewPage([], 1, 0));
  renderReviews();
  expect(await screen.findByText("Chưa có đánh giá nào")).toBeVisible();
  await vi.waitFor(() => {
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("retries the summary and the list independently", async () => {
  const recovered = [getSummary, getPage];
  getSummary = unavailable;
  getPage = unavailable;
  renderReviews();
  expect(await screen.findByRole("alert")).toHaveTextContent("Hệ thống đang gặp sự cố.");
  expect(await screen.findByText("Không tải được tổng hợp đánh giá.")).toBeVisible();
  [getSummary, getPage] = recovered;
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByText("Nhận xét 1")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Tải lại tổng hợp" }));
  expect(await screen.findByText("12 đánh giá")).toBeVisible();
});

it("rejects malformed review data and unsupported options", () => {
  for (const payload of [
    null,
    { ...summary, reviewCount: 13 },
    { ...summary, averageRating: null },
    { ...summary, averageRating: 5.1 },
    { ...summary, fiveStarCount: "8" },
  ]) {
    expect(() => mapReviewSummary(payload)).toThrow(TypeError);
  }
  for (const payload of [
    null,
    { items: {} },
    { ...reviewPage([]), totalPages: -1 },
    reviewPage([review(1, { reviewId: "x" })]),
    reviewPage([review(1, { rating: 0 })]),
    reviewPage([review(1, { comment: 1 })]),
    reviewPage([review(1, { createdAtUtc: "2026-12-01T08:30:00" })]),
    reviewPage([review(1, { updatedAtUtc: "x" })]),
  ]) {
    expect(() => mapReviewPage(payload)).toThrow(TypeError);
  }
  for (const options of [{ page: 0 }, { page: 1.5 }, { rating: 6 }, { rating: "5" }]) {
    expect(() => getProductReviewsQueryOptions(productId, options)).toThrow(TypeError);
  }
});
