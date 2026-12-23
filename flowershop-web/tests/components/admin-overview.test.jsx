import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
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
let revenue;

beforeEach(() => {
  products = [product];
  revenue = {
    today: { amount: 0, orderCount: 0 },
    last7Days: { amount: 390000, orderCount: 1 },
    thisMonth: { amount: 1240000, orderCount: 3 },
    days: [
      { date: "2026-12-21", amount: 850000, orderCount: 2 },
      { date: "2026-12-22", amount: 390000, orderCount: 1 },
      { date: "2026-12-23", amount: 0, orderCount: 0 },
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path) => {
      if (path.includes("adminProducts")) {
        return Response.json({ value: products, "@odata.count": products.length });
      }
      if (path.includes("revenue")) return Response.json(revenue);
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

function show(props) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AdminOverview accountId="10000000-0000-4000-8000-000000000002" {...props} />
    </QueryClientProvider>,
  );
}

it("counts open orders, shows the new ones and lists products that run out", async () => {
  show();
  const tiles = within(screen.getByRole("navigation", { name: "Đơn hàng cần xử lý" }));
  expect(await tiles.findByText("7")).toBeVisible();
  expect(await tiles.findByText("–")).toBeVisible();
  expect(await tiles.findByText("23")).toBeVisible();
  expect(tiles.getByRole("link", { name: "Chờ xác nhận" })).toHaveAttribute("aria-current", "page");
  expect(tiles.getByRole("link", { name: "Đang giao" })).toHaveAttribute("href", "/admin?status=3");
  expect(tiles.getByRole("link", { name: "Chờ hoàn tiền" })).toHaveAttribute(
    "href",
    "/admin?payment=6",
  );
  expect(await screen.findByText("Không còn đơn nào ở bước này")).toBeVisible();
  expect(await screen.findByRole("link", { name: "Bó hồng" })).toHaveAttribute(
    "href",
    `/admin/products/${product.Id}`,
  );
  expect(screen.getByText("Còn 2")).toBeVisible();
  const manage = within(screen.getByRole("region", { name: "Quản lý cửa hàng" }));
  expect(manage.getAllByRole("link")).toHaveLength(6);
  const path = fetch.mock.calls.find(([url]) => url.includes("adminProducts"))[0];
  expect(new URL(path, "http://localhost").searchParams.get("$filter")).toBe(
    "IsActive eq true and StockQuantity le 5",
  );
});

it("opens the view of the address and falls back to the new orders", async () => {
  show({ payment: 6 });
  expect(screen.getByRole("link", { name: /^Chờ hoàn tiền/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
  cleanup();
  show({ status: 5 });
  expect(screen.getByRole("link", { name: /^Chờ xác nhận/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

it("says so when nothing runs out", async () => {
  products = [];
  show();
  expect(await screen.findByText("Mọi sản phẩm đang bán đều còn trên 5.")).toBeVisible();
});

it("shows the revenue totals, the best day and the days with money", async () => {
  show();
  const section = within(screen.getByRole("region", { name: "Doanh thu" }));
  expect(await section.findByText(/^1\.240\.000/)).toBeVisible();
  expect(section.getByText("3 đơn đã thu tiền")).toBeVisible();
  expect(section.getByText(/Cao nhất 30 ngày qua/)).toHaveTextContent(/21\/12\/2026 · 850\.000/);
  // Header, 22/12 and 21/12: the day without money is left out.
  const rows = section.getAllByRole("row", { hidden: true });
  expect(rows).toHaveLength(3);
  expect(rows[1]).toHaveTextContent("22/12/2026");
});

it("says so when no money came in", async () => {
  revenue.days = [{ date: "2026-12-23", amount: 0, orderCount: 0 }];
  show();
  expect(await screen.findByText("Chưa thu tiền đơn nào trong 30 ngày qua.")).toBeVisible();
});
