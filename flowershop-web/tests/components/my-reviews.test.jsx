import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mapMyReview } from "@/features/reviews/my-review-service";
import MyReviews from "@/features/reviews/my-reviews";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";

const accountId = "10000000-0000-4000-8000-000000000001";
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const item = {
  orderItemId: "70000000-0000-4000-8000-000000000001",
  orderId: "60000000-0000-4000-8000-000000000001",
  orderCode: "FS-1",
  productId: "50000001-0000-4000-8000-000000000001",
  productName: "Bó hoa 1",
};
const review = {
  ...item,
  orderItemId: "70000000-0000-4000-8000-000000000002",
  productName: "Bó hoa 2",
  reviewId: "80000000-0000-4000-8000-000000000002",
  rating: 3,
  comment: "Tạm ổn",
  status: 1,
  moderationReason: "Có số điện thoại",
  createdAtUtc: "2026-12-20T10:00:00Z",
};
let eligible;
let mine;
let write;

beforeEach(() => {
  vi.mocked(notify).mockReset();
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  eligible = [item];
  mine = [review];
  write = () => Response.json(review);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) => {
      if (method !== "GET") return write();
      return Response.json({ items: path.includes("eligible") ? eligible : mine, totalPages: 1 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MyReviews accountId={accountId} />
    </QueryClientProvider>,
  );
}
const writes = () => fetch.mock.calls.filter(([, { method }]) => method !== "GET");

it("rejects malformed reviews", () => {
  for (const change of [{ rating: 6 }, { status: 9 }, { createdAtUtc: "2026" }, { comment: 1 }]) {
    expect(() => mapMyReview({ ...review, ...change })).toThrow(TypeError);
  }
});

it("requires a rating, then sends the new review for the purchased item", async () => {
  write = () => Response.json(review, { status: 201 });
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Viết đánh giá Bó hoa 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(await screen.findByText("Vui lòng chọn số sao.")).toBeInTheDocument();
  expect(writes()).toHaveLength(0);
  fireEvent.click(screen.getByLabelText("5 sao"));
  fireEvent.change(screen.getByLabelText("Nhận xét"), { target: { value: "  " } });
  eligible = [];
  fireEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("success", "Đã lưu đánh giá.");
  });
  expect(writes()[0][0]).toBe("/api/private/reviews.create");
  expect(JSON.parse(writes()[0][1].body)).toEqual({
    orderItemId: item.orderItemId,
    rating: 5,
    comment: null,
  });
  expect(await screen.findByText("Chưa có sản phẩm chờ đánh giá")).toBeInTheDocument();
});

it("explains a hidden review and keeps the form after a refused change", async () => {
  write = () => Response.json({ status: 409, code: "REVIEW_NOT_EDITABLE" }, { status: 409 });
  show();
  expect(await screen.findByText("Lý do ẩn: Có số điện thoại")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Sửa" }));
  expect(screen.getByLabelText("3 sao")).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Lưu đánh giá" }));
  expect(await screen.findByText("Đánh giá này không còn chỉnh sửa được.")).toBeInTheDocument();
  expect(screen.getByLabelText("Nhận xét")).toHaveValue("Tạm ổn");
});

it("removes a review once and offers no actions on a removed one", async () => {
  write = () => new Response(null, { status: 204 });
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Xóa" }));
  mine = [{ ...review, status: 2 }];
  const confirm = screen.getByRole("button", { name: "Xóa đánh giá" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  const written = screen.getByRole("region", { name: "Đánh giá đã viết" });
  expect(await within(written).findByText("Đã xóa")).toBeInTheDocument();
  expect(within(written).queryByRole("button")).not.toBeInTheDocument();
  expect(writes()).toHaveLength(1);
});
