import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AdminCategoryList from "@/features/admin-categories/admin-category-list";
import AdminProductList from "@/features/admin-products/admin-product-list";
import { mapAdminProduct, saveProduct } from "@/features/admin-products/admin-product-service";
import NewProduct from "@/features/admin-products/new-product";
import ProductEditor from "@/features/admin-products/product-editor";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";

const accountId = "10000000-0000-4000-8000-000000000002";
const router = { push: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const id = "64000000-0000-4000-8000-000000000001";
const category = {
  Id: "20000000-0000-4000-8000-000000000001",
  Name: "Hoa hồng",
  Slug: "hoa-hong",
  Description: "Hoa tươi",
  CreatedAt: "2026-12-01T08:30:00Z",
};
const product = {
  Id: id,
  Name: "Bó hồng",
  Slug: "bo-hong",
  Description: null,
  Price: 350000,
  StockQuantity: 5,
  IsActive: true,
  CategoryId: category.Id,
};
const image = (number) => ({
  id: `65000000-0000-4000-8000-00000000000${number}`,
  imageUrl: `https://images.example.test/${number}.png`,
  isPrimary: number === 1,
});
let write;
let current;

beforeEach(() => {
  router.replace.mockReset();
  vi.mocked(notify).mockReset();
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  current = product;
  write = () => Response.json({ id });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) => {
      if (method !== "GET") return write();
      if (path.includes("adminProducts.images")) return Response.json([image(1), image(2)]);
      if (path.includes("adminProducts.detail")) return Response.json(current);
      const items = [path.includes("categories") ? category : current];
      return Response.json({ value: items, "@odata.count": items.length });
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
const refuse = (status, code) => () => Response.json({ status, code }, { status });
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name, scope = screen) => fireEvent.click(scope.getByRole("button", { name }));

it("rejects malformed products", async () => {
  for (const change of [{ Price: -1 }, { StockQuantity: 1.5 }, { IsActive: 1 }, { Slug: "" }]) {
    expect(() => mapAdminProduct({ ...product, ...change })).toThrow(TypeError);
  }
  write = () => Response.json({});
  await expect(saveProduct(accountId, { values: {} })).rejects.toThrow(TypeError);
});

it("lists products with the chosen filters", async () => {
  show(
    <AdminProductList
      accountId={accountId}
      search="Bó"
      active={false}
      category={category.Id}
      page={1}
    />,
  );
  expect(await screen.findByRole("link", { name: "Bó hồng" })).toHaveAttribute(
    "href",
    `/admin/products/${id}`,
  );
  const url = fetch.mock.calls.find(([path]) => path.includes("adminProducts.list"))[0];
  const filter = new URL(url, "http://localhost").searchParams.get("$filter");
  expect(filter).toContain("contains(Name,'Bó')");
  expect(filter).toContain("IsActive eq false");
  expect(filter).toContain(`CategoryId eq ${category.Id}`);
});

it("creates a product with a suggested link and opens it", async () => {
  show(<NewProduct accountId={accountId} />);
  await screen.findByRole("option", { name: "Hoa hồng" });
  type(/^Tên sản phẩm/, "Giỏ hoa Đà Lạt");
  fireEvent.blur(screen.getByLabelText(/^Tên sản phẩm/));
  expect(screen.getByLabelText(/^Đường dẫn/)).toHaveValue("gio-hoa-da-lat");
  type(/^Giá bán/, "250000");
  type(/^Danh mục/, category.Id);
  press("Lưu sản phẩm");
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/admin/products/${id}`));
  expect(JSON.parse(writes()[0][1].body)).toEqual({
    name: "Giỏ hoa Đà Lạt",
    slug: "gio-hoa-da-lat",
    description: null,
    price: 250000,
    categoryId: category.Id,
    stockQuantity: 0,
    isActive: false,
  });
});

it("shows the chosen pictures and sends them once the product exists", async () => {
  show(<NewProduct accountId={accountId} />);
  await screen.findByRole("option", { name: "Hoa hồng" });
  const files = ["a.png", "b.png"].map((name) => new File([name], name, { type: "image/png" }));
  fireEvent.change(screen.getByLabelText("Hình ảnh"), { target: { files } });
  expect(await screen.findByRole("img", { name: "Ảnh 2" })).toBeInTheDocument();
  press("Bỏ ảnh 1");
  expect(screen.queryByRole("img", { name: "Ảnh 2" })).not.toBeInTheDocument();
  type(/^Tên sản phẩm/, "Bánh kem dâu");
  type(/^Đường dẫn/, "banh-kem-dau");
  type(/^Giá bán/, "250000");
  type(/^Danh mục/, category.Id);
  press("Lưu sản phẩm");
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/admin/products/${id}`));
  expect(writes()).toHaveLength(2);
  expect(writes()[1][0]).toContain("adminProducts.uploadImage");
  expect(writes()[1][1].body.get("file").name).toBe("b.png");
});

it("updates a product without sending its stock and shows a refused link", async () => {
  write = refuse(409, "PRODUCT_SLUG_EXISTS");
  show(<ProductEditor accountId={accountId} productId={id} />);
  await screen.findByRole("option", { name: "Hoa hồng" });
  expect(screen.getByLabelText(/^Danh mục/)).toHaveValue(category.Id);
  press("Lưu sản phẩm");
  expect(
    await screen.findByText("Đường dẫn này đã được sản phẩm khác sử dụng."),
  ).toBeInTheDocument();
  const [path, { method, body }] = writes()[0];
  expect([path, method]).toEqual([expect.stringContaining("adminProducts.update"), "PUT"]);
  expect(JSON.parse(body)).not.toHaveProperty("stockQuantity");
});

it("never takes more than the stock", async () => {
  show(<ProductEditor accountId={accountId} productId={id} />);
  await screen.findByText("Tồn kho");
  type("Số lượng thay đổi", "6");
  press("Giảm bớt");
  expect(await screen.findByText("Trong kho chỉ còn 5.")).toBeInTheDocument();
  expect(writes()).toHaveLength(0);
  type("Số lượng thay đổi", "2");
  press("Giảm bớt");
  await waitFor(() => expect(notify).toHaveBeenCalledWith("success", "Đã cập nhật tồn kho."));
  expect(writes()[0][0]).toContain("adminProducts.decreaseStock");
  expect(JSON.parse(writes()[0][1].body)).toEqual({ quantity: 2 });
});

it("only adds stock to a product that is not for sale", async () => {
  current = { ...product, IsActive: false };
  show(<ProductEditor accountId={accountId} productId={id} />);
  expect(await screen.findByRole("button", { name: "Giảm bớt" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Nhập thêm" })).toBeEnabled();
});

it("uploads allowed images only and sends the file as form data", async () => {
  show(<ProductEditor accountId={accountId} productId={id} />);
  const input = await screen.findByLabelText("Thêm hình ảnh");
  const choose = (file) => fireEvent.change(input, { target: { files: [file] } });
  choose(new File(["x"], "hoa.gif", { type: "image/gif" }));
  expect(notify).toHaveBeenCalledWith("error", expect.stringContaining("tối đa 5 MB"));
  expect(writes()).toHaveLength(0);
  const file = new File(["x"], "hoa.png", { type: "image/png" });
  choose(file);
  await waitFor(() => expect(notify).toHaveBeenCalledWith("success", "Đã thêm hình ảnh."));
  const { body, headers } = writes()[0][1];
  expect(body.get("file")).toBe(file);
  expect(new Headers(headers).has("content-type")).toBe(false);
});

it("reorders with every image id and reports a refused change", async () => {
  show(<ProductEditor accountId={accountId} productId={id} />);
  const second = within(await screen.findByRole("listitem", { name: "Ảnh 2" }));
  press("Lên trước", second);
  await waitFor(() => expect(notify).toHaveBeenCalledWith("success", "Đã đổi thứ tự."));
  expect(JSON.parse(writes()[0][1].body)).toEqual({ imageIds: [image(2).id, image(1).id] });
  write = refuse(409, "PRIMARY_IMAGE_CONFLICT");
  press("Đặt làm ảnh chính", second);
  await waitFor(() =>
    expect(notify).toHaveBeenCalledWith(
      "error",
      expect.stringContaining("Không thể đổi ảnh chính"),
    ),
  );
});

it("creates a category and keeps the form open when it is refused", async () => {
  show(<AdminCategoryList accountId={accountId} page={1} />);
  await screen.findByRole("heading", { name: "Hoa hồng" });
  press("Thêm danh mục");
  await waitFor(() => expect(screen.getByLabelText(/^Tên danh mục/)).toHaveFocus());
  type(/^Tên danh mục/, "Hoa cưới");
  fireEvent.blur(screen.getByLabelText(/^Tên danh mục/));
  write = refuse(409, "CATEGORY_SLUG_EXISTS");
  press("Lưu danh mục");
  expect(
    await screen.findByText("Đường dẫn này đã được danh mục khác sử dụng."),
  ).toBeInTheDocument();
  write = () => Response.json({ id });
  press("Lưu danh mục");
  await waitFor(() => expect(notify).toHaveBeenCalledWith("success", "Đã lưu danh mục."));
  expect(JSON.parse(writes()[1][1].body)).toEqual({
    name: "Hoa cưới",
    slug: "hoa-cuoi",
    description: null,
  });
  expect(screen.queryByLabelText(/^Tên danh mục/)).not.toBeInTheDocument();
});

it("deletes a category after confirmation", async () => {
  write = () => new Response(null, { status: 204 });
  show(<AdminCategoryList accountId={accountId} page={1} />);
  press("Xóa", within(await screen.findByRole("group", { name: "Thao tác với Hoa hồng" })));
  expect(writes()).toHaveLength(0);
  press("Xóa danh mục", within(screen.getByRole("alertdialog")));
  await waitFor(() => expect(writes()[0][0]).toContain("adminCategories.remove"));
});
