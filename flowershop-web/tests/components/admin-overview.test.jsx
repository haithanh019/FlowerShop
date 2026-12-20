import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminOverview from "@/features/admin-dashboard/admin-overview";
import { createQueryClient } from "@/lib/query/query-client";

vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));

const product = {
  Id: "64000000-0000-4000-8000-000000000001",
  Name: "Bó hồng",
  Slug: "bo-hong",
  Price: 350000,
  StockQuantity: 2,
  IsActive: true,
  CategoryId: "20000000-0000-4000-8000-000000000001",
};
let products;

beforeEach(() => {
  products = [product];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path) => {
      if (path.includes("adminProducts")) {
        return Response.json({ value: products, "@odata.count": products.length });
      }
      const { searchParams } = new URL(path, "http://localhost");
      if (searchParams.get("paymentStatus") === "6") {
        return Response.json({ items: [], totalCount: 23, totalPages: 1 });
      }
      const status = searchParams.get("status");
      if (status === "3") return Response.json({ status: 500 }, { status: 500 });
      return Response.json({ items: [], totalCount: Number(status) + 7, totalPages: 1 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AdminOverview accountId="10000000-0000-4000-8000-000000000002" />
    </QueryClientProvider>,
  );
}

it("counts open orders, links to them and lists products that run out", async () => {
  show();
  const orders = within(screen.getByRole("region", { name: "Đơn hàng cần xử lý" }));
  expect(await orders.findByText("7")).toBeVisible();
  expect(await orders.findByText("–")).toBeVisible();
  expect(orders.getByRole("link", { name: "Chờ xác nhận" })).toHaveAttribute(
    "href",
    "/admin/orders?status=0",
  );
  expect(await orders.findByText("23")).toBeVisible();
  expect(orders.getByRole("link", { name: "Chờ hoàn tiền" })).toHaveAttribute(
    "href",
    "/admin/orders?payment=6",
  );
  expect(await screen.findByRole("link", { name: "Bó hồng" })).toHaveAttribute(
    "href",
    `/admin/products/${product.Id}`,
  );
  expect(screen.getByText("Còn 2")).toBeVisible();
  const path = fetch.mock.calls.find(([url]) => url.includes("adminProducts"))[0];
  expect(new URL(path, "http://localhost").searchParams.get("$filter")).toBe(
    "IsActive eq true and StockQuantity le 5",
  );
});

it("says so when nothing runs out", async () => {
  products = [];
  show();
  expect(await screen.findByText("Mọi sản phẩm đang bán đều còn trên 5.")).toBeVisible();
});
