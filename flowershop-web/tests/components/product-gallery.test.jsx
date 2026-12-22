import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProductGallery from "@/features/products/product-gallery";
import { mapProductImages } from "@/features/products/product-image-service";
import { createQueryClient } from "@/lib/query/query-client";

const productId = "5d1c3a52-7d0b-4c51-9f8a-1f2e3d4c5b6a";
const image = (number, isPrimary = false) => ({
  id: `0000000${number}-0000-4000-8000-000000000003`,
  productId,
  imageUrl: `https://images.example.test/${number}.png`,
  isPrimary,
  sortOrder: number,
  createdAt: "2026-12-01T08:30:00",
});
const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderGallery() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <ProductGallery productId={productId} productName="Bó hồng đỏ" />
    </QueryClientProvider>,
  );
}

it("starts with the primary image and scrolls to a chosen one", async () => {
  // jsdom has no scrolling.
  const scrollTo = vi.fn();
  Element.prototype.scrollTo = scrollTo;
  try {
    fetchMock.mockResolvedValue(Response.json([image(1), image(2, true), image(3)]));
    renderGallery();
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải ảnh sản phẩm...");
    const first = await screen.findByRole("img", { name: "Bó hồng đỏ – ảnh 1/3" });
    expect(first).toHaveAttribute("src", "https://images.example.test/2.png");
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/bff/products.images/${productId}`);
    const track = first.closest("ul");
    Object.defineProperty(track, "clientWidth", { value: 100 });
    const third = screen.getByRole("button", { name: "Xem ảnh 3" });
    expect(third).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(third);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: undefined });
    track.scrollLeft = 200;
    fireEvent.scroll(track);
    expect(third).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("3/3")).toBeInTheDocument();
  } finally {
    delete Element.prototype.scrollTo;
  }
});

it("shows a single image without thumbnails and replaces a broken file", async () => {
  fetchMock.mockResolvedValue(Response.json([image(1)]));
  renderGallery();
  const main = await screen.findByRole("img", { name: "Bó hồng đỏ" });
  expect(screen.queryByRole("list", { name: "Ảnh sản phẩm" })).not.toBeInTheDocument();
  fireEvent.error(main);
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

it("opens the pictures large and returns to the one seen last", async () => {
  // jsdom has no modal dialogs and no scrolling.
  const scrollTo = vi.fn();
  Element.prototype.scrollTo = scrollTo;
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  try {
    fetchMock.mockResolvedValue(Response.json([image(1), image(2, true), image(3)]));
    renderGallery();
    fireEvent.click(await screen.findByRole("button", { name: "Phóng to ảnh" }));
    const dialog = screen.getByRole("dialog", { name: "Ảnh Bó hồng đỏ" });
    expect(within(dialog).getAllByRole("img")).toHaveLength(3);
    const track = within(dialog).getByRole("list");
    Object.defineProperty(track, "clientWidth", { value: 100 });
    fireEvent.click(within(dialog).getByRole("button", { name: "Ảnh trước" }));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: undefined });
    track.scrollLeft = 200;
    fireEvent.scroll(track);
    expect(within(dialog).getByText("3 / 3")).toBeVisible();
    fireEvent.keyDown(dialog, { key: "ArrowRight" });
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: undefined });
    fireEvent.click(within(dialog).getByRole("button", { name: "Đóng ảnh" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Bó hồng đỏ – ảnh 3/3" })).toBeVisible();
  } finally {
    delete Element.prototype.scrollTo;
    delete HTMLDialogElement.prototype.showModal;
    delete HTMLDialogElement.prototype.close;
  }
});

it("falls back quietly when a product has no images", async () => {
  fetchMock.mockResolvedValue(Response.json([]));
  renderGallery();
  await vi.waitFor(() => {
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
});

it("offers an explicit retry when images cannot be loaded", async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({ status: 502, code: "BACKEND_UNAVAILABLE" }, { status: 502 }),
  );
  fetchMock.mockResolvedValueOnce(Response.json([image(1, true)]));
  renderGallery();
  expect(await screen.findByText("Không tải được ảnh sản phẩm.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Tải lại ảnh" }));
  expect(await screen.findByRole("img", { name: "Bó hồng đỏ" })).toBeVisible();
});

it("rejects malformed or non-HTTPS image data", () => {
  for (const payload of [
    null,
    { value: [] },
    [{ ...image(1), id: "x" }],
    [{ ...image(1), imageUrl: "http://images.example.test/1.png" }],
    [{ ...image(1), imageUrl: "javascript:alert(1)" }],
    [{ ...image(1), imageUrl: null }],
    [{ ...image(1), isPrimary: "true" }],
  ]) {
    expect(() => mapProductImages(payload)).toThrow(TypeError);
  }
  expect(Object.isFrozen(mapProductImages([image(1)]))).toBe(true);
});
