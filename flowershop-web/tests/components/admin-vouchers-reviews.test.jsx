import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminReviewList from "@/features/admin-reviews/admin-review-list";
import { mapAdminVoucher } from "@/features/admin-vouchers/admin-voucher-service";
import VoucherEditor from "@/features/admin-vouchers/voucher-editor";
import VoucherList from "@/features/admin-vouchers/voucher-list";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";

const accountId = "10000000-0000-4000-8000-000000000002";
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const voucherId = "62000000-0000-4000-8000-000000000001";
const view = {
  voucher: {
    voucherId,
    code: "QA10",
    description: null,
    discountType: 1,
    discountValue: 10,
    minOrderAmount: 100000,
    maxDiscountAmount: null,
    usageLimit: 5,
    usedCount: 2,
    perUserLimit: null,
    startAtUtc: "2026-12-01T01:00:00Z",
    endAtUtc: "2026-12-31T01:00:00Z",
    isActive: true,
  },
  status: 2,
};
const review = {
  reviewId: "63000000-0000-4000-8000-000000000001",
  orderItemId: "70000000-0000-4000-8000-000000000009",
  orderId: "60000000-0000-4000-8000-000000000001",
  orderCode: "FS-1",
  productId: "50000001-0000-4000-8000-000000000001",
  productName: "Bó hoa 1",
  rating: 2,
  comment: null,
  status: 0,
  moderationReason: null,
  createdAtUtc: "2026-12-20T10:00:00Z",
};
let write;

beforeEach(() => {
  push.mockReset();
  vi.mocked(notify).mockReset();
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  write = () => Response.json({});
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) => {
      if (method !== "GET") return write();
      if (path.includes("detail")) return Response.json(view);
      return Response.json({ items: [path.includes("Reviews") ? review : view], totalPages: 2 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(ui) {
  render(<QueryClientProvider client={createQueryClient()}>{ui}</QueryClientProvider>);
}
const writes = () => fetch.mock.calls.filter(([, { method }]) => method !== "GET");
const refuse = (code) => () => Response.json({ status: 409, code }, { status: 409 });

it("rejects malformed vouchers", () => {
  for (const change of [{ discountType: 9 }, { usedCount: -1 }, { endAtUtc: "2026" }]) {
    expect(() => mapAdminVoucher({ ...view, voucher: { ...view.voucher, ...change } })).toThrow(
      TypeError,
    );
  }
  expect(() => mapAdminVoucher(null)).toThrow(TypeError);
});

it("lists vouchers with filters and pauses one", async () => {
  show(<VoucherList accountId={accountId} code="QA" type={1} status={0} page={1} />);
  expect(await screen.findByText(/Đã dùng\s+2\/5\s+lượt/)).toBeInTheDocument();
  expect(fetch.mock.calls[0][0]).toBe(
    "/api/private/adminVouchers.list?page=1&pageSize=10&codeKeyword=QA&discountType=1&status=0",
  );
  expect(screen.getByRole("link", { name: "Trang tiếp theo" })).toHaveAttribute(
    "href",
    "/admin/vouchers?code=QA&type=1&status=0&page=2",
  );
  fireEvent.click(screen.getByRole("button", { name: "Tạm ngừng mã QA10" }));
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("success", "Đã cập nhật mã giảm giá.");
  });
  expect(JSON.parse(writes()[0][1].body)).toEqual({ isActive: false });
});

it("explains locked terms and keeps the form", async () => {
  write = refuse("VOUCHER_TERMS_LOCKED");
  show(<VoucherEditor accountId={accountId} voucherId={voucherId} />);
  expect(await screen.findByLabelText(/^Mã giảm giá/)).toHaveAttribute("readonly");
  fireEvent.change(screen.getByLabelText(/Mức giảm/), { target: { value: "20" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu mã giảm giá" }));
  expect(await screen.findByText(/Mã đã được dùng nên không thể đổi/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Mức giảm/)).toHaveValue("20");
  expect(push).not.toHaveBeenCalled();
});

it("sends the reason with a hidden review and explains a refusal", async () => {
  write = refuse("INVALID_REVIEW_STATUS_TRANSITION");
  show(<AdminReviewList accountId={accountId} status={0} rating={2} page={1} />);
  fireEvent.click(await screen.findByRole("button", { name: "Ẩn đánh giá Bó hoa 1" }));
  expect(fetch.mock.calls[0][0]).toContain("status=0&rating=2");
  fireEvent.change(screen.getByLabelText(/Lý do ẩn/), { target: { value: " Quảng cáo " } });
  fireEvent.click(screen.getByRole("button", { name: "Ẩn đánh giá" }));
  expect(await screen.findByText(/Đánh giá đã thay đổi trạng thái/)).toBeInTheDocument();
  expect(JSON.parse(writes()[0][1].body)).toEqual({ status: 1, moderationReason: "Quảng cáo" });
});
