import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { parseRecentProducts } from "@/features/products/recent-products";
import RecentlyViewed from "@/features/products/recently-viewed";
import { createQueryClient } from "@/lib/query/query-client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const KEY = "flowershop:recent-products";
const id = (number) => `5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6${number}`;
const saved = () => JSON.parse(window.localStorage.getItem(KEY));

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path) => {
      const key = new URL(path, "http://localhost").pathname.split("/").at(-1);
      if (!key.startsWith("5d1c") || key === id(3)) {
        return Response.json({ status: 404, code: "RESOURCE_NOT_FOUND" }, { status: 404 });
      }
      return Response.json({
        Id: key,
        Name: `Bó hoa ${key.at(-1)}`,
        Slug: `bo-hoa-${key.at(-1)}`,
        Description: null,
        Price: 450000,
        CategoryId: id(9),
        IsInStock: true,
        CreatedAt: "2026-12-01T08:30:00Z",
        AverageRating: null,
        ReviewCount: 0,
      });
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function show(props) {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RecentlyViewed {...props} />
    </QueryClientProvider>,
  );
}

it("remembers the open product first and offers the others that are still sold", async () => {
  window.localStorage.setItem(KEY, JSON.stringify([id(1), id(2), id(3)]));
  show({ currentId: id(2) });
  expect(saved()).toEqual([id(2), id(1), id(3)]);
  const section = screen.getByRole("region", { name: "Sản phẩm vừa xem" });
  expect(await within(section).findByRole("link", { name: "Bó hoa 1" })).toHaveAttribute(
    "href",
    "/products/bo-hoa-1",
  );
  await waitFor(() => {
    expect(within(section).getAllByRole("listitem")).toHaveLength(1);
  });
});

it("keeps at most seven products and clears the list on request", async () => {
  window.localStorage.setItem(KEY, JSON.stringify([1, 2, 4, 5, 6, 7, 8].map(id)));
  show({ currentId: id(9) });
  expect(saved()).toEqual([9, 1, 2, 4, 5, 6, 7].map(id));
  fireEvent.click(screen.getByRole("button", { name: "Xóa danh sách" }));
  expect(window.localStorage.getItem(KEY)).toBeNull();
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
});

it("ignores a damaged list and a browser that refuses storage", () => {
  for (const stored of [null, "x", "{}", '["../a", 5]']) {
    expect(parseRecentProducts(stored)).toEqual([]);
  }
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("denied");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("denied");
  });
  show({ currentId: id(1) });
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
});
