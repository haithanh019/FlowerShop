import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AddressBook from "@/features/addresses/address-book";
import { findArea } from "@/features/addresses/area-service";
import { mapAddress, mapAddressList } from "@/features/addresses/address-service";
import { addressSchema, toAddressFormValues } from "@/features/addresses/address.schema";
import { createQueryClient } from "@/lib/query/query-client";
import { notify } from "@/lib/ui/notify";

const accountId = "10000000-0000-4000-8000-000000000001";
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession: vi.fn() }) }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const address = (number, overrides = {}) => ({
  addressId: `2000000${number}-0000-4000-8000-000000000001`,
  recipientName: `Người nhận ${number}`,
  recipientPhone: "0912 345 678",
  addressLine: `${number} Lê Lợi`,
  ward: "Hải Đình",
  district: "Đồng Hới",
  province: "Quảng Bình",
  countryCode: "VN",
  postalCode: null,
  isDefault: number === 1,
  createdAtUtc: "2026-12-01T08:30:00Z",
  updatedAtUtc: null,
  ...overrides,
});
const failure = (status, code, fields) => Response.json({ status, code, fields }, { status });
const AREAS = {
  "/api/provinces": [
    { code: 44, name: "Tỉnh Quảng Bình" },
    { code: 45, name: "Tỉnh Quảng Trị" },
  ],
  "/api/provinces?province=44": [
    { code: 450, name: "Thành Phố Đồng Hới" },
    { code: 455, name: "Huyện Bố Trạch" },
  ],
  "/api/provinces?district=450": [
    { code: 1, name: "Phường Hải Đình" },
    { code: 2, name: "Phường Đồng Phú" },
  ],
  "/api/provinces?district=455": [{ code: 3, name: "Xã Sơn Trạch" }],
};
const PROFILE = {
  userId: accountId,
  fullName: "Nguyễn An",
  email: "an@example.test",
  phoneNumber: "0987 654 321",
  isEmailVerified: true,
  createdAtUtc: "2026-12-01T08:30:00Z",
};
let areas;
let list;
let write;

beforeEach(() => {
  vi.mocked(notify).mockReset();
  // jsdom does not implement modal dialogs.
  HTMLDialogElement.prototype.showModal = vi.fn(function showModal() {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function close() {
    this.open = false;
  });
  areas = AREAS;
  list = [address(1), address(2)];
  write = () => new Response(null, { status: 204 });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) => {
      if (method !== "GET") return write();
      if (path.startsWith("/api/provinces")) {
        return areas[path] ? Response.json(areas[path]) : failure(502, "BACKEND_UNAVAILABLE");
      }
      return Response.json(path.includes("profile.get") ? PROFILE : list);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderBook() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AddressBook accountId={accountId} />
    </QueryClientProvider>,
  );
}
const calls = (method) => fetch.mock.calls.filter(([, init]) => init.method === method);
const field = (label) => screen.getByLabelText(label, { exact: false });
const options = (label) =>
  within(field(label))
    .getAllByRole("option")
    .map((option) => option.textContent);
const actions = (number) =>
  screen.findByRole("group", { name: new RegExp(`Người nhận ${number},`) });

it("applies the Backend limits and normalizes optional values", () => {
  const { id, isDefault, ...values } = mapAddress(address(1));
  expect([id, isDefault]).toEqual([address(1).addressId, true]);
  const valid = toAddressFormValues(values);
  expect(addressSchema.parse({ ...valid, countryCode: " vn ", postalCode: " " })).toEqual(values);
  for (const change of [
    { recipientName: "A" },
    { recipientPhone: "123456" },
    { addressLine: " " },
    { addressLine: "a".repeat(301) },
    { ward: "a".repeat(101) },
    { countryCode: "VNM" },
    { postalCode: "1".repeat(21) },
    { province: "Tỉnh Quảng Trị" },
    { isDefault: true },
  ]) {
    expect(addressSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  }
});

it("rejects malformed address responses", () => {
  for (const broken of [{}, [null], [address(1, { isDefault: 1 })], [address(1, { ward: "" })]]) {
    expect(() => mapAddressList(broken)).toThrow(TypeError);
  }
});

it("sends an edit without default or id fields, then reads the list again", async () => {
  write = () => Response.json(address(2, { ward: "Phường Đồng Phú" }));
  renderBook();
  fireEvent.click(within(await actions(2)).getByRole("button", { name: "Sửa" }));
  expect(screen.getByLabelText(/^Tên người nhận/)).toHaveValue("Người nhận 2");
  // A name written by hand is found in the list.
  await waitFor(() => {
    expect(field("Phường/Xã")).toHaveDisplayValue("Phường Hải Đình");
  });
  fireEvent.change(field("Phường/Xã"), { target: { value: "Phường Đồng Phú" } });
  list = [address(1), address(2, { ward: "Phường Đồng Phú" })];
  fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
  expect(
    await screen.findByText(/2 Lê Lợi, Phường Đồng Phú, Đồng Hới, Quảng Bình$/),
  ).toBeInTheDocument();
  const [path, init] = calls("PUT")[0];
  expect(path).toBe(`/api/private/addresses.update/${address(2).addressId}`);
  const body = JSON.parse(init.body);
  expect(body).toMatchObject({
    ward: "Phường Đồng Phú",
    province: "Quảng Bình",
    postalCode: null,
  });
  expect(body).not.toHaveProperty("isDefault");
  expect(body).not.toHaveProperty("id");
  expect(calls("GET").filter(([url]) => url.includes("addresses.list"))).toHaveLength(2);
});

it("keeps the form open with its input when saving fails", async () => {
  write = () => failure(400, "VALIDATION_FAILED", ["district"]);
  renderBook();
  fireEvent.click(within(await actions(2)).getByRole("button", { name: "Sửa" }));
  fireEvent.change(field("Số nhà"), { target: { value: "9 Lê Lợi" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
  expect(await screen.findByText(/Vui lòng kiểm tra lại thông tin đã nhập/)).toBeInTheDocument();
  expect(field("Quận/Huyện")).toHaveAttribute("aria-invalid", "true");
  expect(field("Số nhà")).toHaveValue("9 Lê Lợi");
  expect(calls("PUT")).toHaveLength(1);
});

it("refreshes the list when the address was already removed elsewhere", async () => {
  write = () => failure(404, "ADDRESS_NOT_FOUND");
  renderBook();
  const group = await actions(2);
  list = [address(1)];
  fireEvent.click(within(group).getByRole("button", { name: "Đặt làm mặc định" }));
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("error", "Địa chỉ này không còn tồn tại.");
  });
  expect(screen.queryByText("Người nhận 2")).not.toBeInTheDocument();
});

it("removes an address only after confirmation", async () => {
  renderBook();
  fireEvent.click(within(await actions(2)).getByRole("button", { name: "Xóa" }));
  expect(calls("DELETE")).toHaveLength(0);
  list = [address(1)];
  const confirm = screen.getByRole("button", { name: "Xóa địa chỉ" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await waitFor(() => {
    expect(notify).toHaveBeenCalledWith("success", "Đã xóa địa chỉ.");
  });
  expect(calls("DELETE")).toHaveLength(1);
  expect(calls("DELETE")[0][0]).toBe(`/api/private/addresses.remove/${address(2).addressId}`);
  expect(screen.queryByText("Người nhận 2")).not.toBeInTheDocument();
});

async function openNewForm() {
  renderBook();
  await actions(1);
  fireEvent.click(screen.getByRole("button", { name: "Thêm địa chỉ" }));
}

it("fills a new address from the profile and narrows the areas step by step", async () => {
  write = () => Response.json(address(3));
  await openNewForm();
  await waitFor(() => {
    expect(field("Tên người nhận")).toHaveValue("Nguyễn An");
  });
  expect(field("Điện thoại người nhận")).toHaveValue("0987 654 321");
  // The shop delivers in one province only, so it is chosen from the start.
  await waitFor(() => {
    expect(options("Quận/Huyện")).toContain("Thành Phố Đồng Hới");
  });
  expect(options("Tỉnh/Thành phố")).toEqual(["Chọn tỉnh/thành phố", "Tỉnh Quảng Bình"]);
  expect(field("Tỉnh/Thành phố")).toHaveValue("Tỉnh Quảng Bình");
  expect(field("Phường/Xã")).toBeDisabled();
  expect(options("Phường/Xã")).toEqual(["Chọn quận/huyện trước"]);
  fireEvent.change(field("Quận/Huyện"), { target: { value: "Thành Phố Đồng Hới" } });
  await waitFor(() => {
    expect(options("Phường/Xã")).toContain("Phường Đồng Phú");
  });
  fireEvent.change(field("Phường/Xã"), { target: { value: "Phường Đồng Phú" } });

  // Another district starts again below it.
  fireEvent.change(field("Quận/Huyện"), { target: { value: "Huyện Bố Trạch" } });
  await waitFor(() => {
    expect(options("Phường/Xã")).toEqual(["Chọn phường/xã", "Xã Sơn Trạch"]);
  });
  expect(field("Phường/Xã")).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
  expect(await screen.findByText("Vui lòng chọn phường/xã.")).toBeInTheDocument();
  expect(calls("POST")).toHaveLength(0);
  fireEvent.change(field("Phường/Xã"), { target: { value: "Xã Sơn Trạch" } });
  fireEvent.change(field("Số nhà"), { target: { value: "12 Bạch Đằng" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
  await waitFor(() => {
    expect(calls("POST")).toHaveLength(1);
  });
  expect(JSON.parse(calls("POST")[0][1].body)).toEqual({
    recipientName: "Nguyễn An",
    recipientPhone: "0987 654 321",
    addressLine: "12 Bạch Đằng",
    ward: "Xã Sơn Trạch",
    district: "Huyện Bố Trạch",
    province: "Tỉnh Quảng Bình",
    countryCode: "VN",
    postalCode: null,
  });
});

it("marks an address outside the area and saves it only in the delivery province", async () => {
  list = [address(1, { ward: "Phường 1", district: "Đông Hà", province: "Tỉnh Quảng Trị" })];
  write = () => Response.json(address(1));
  renderBook();
  const group = await actions(1);
  expect(screen.getByText("Ngoài khu vực giao hàng")).toBeInTheDocument();
  fireEvent.click(within(group).getByRole("button", { name: "Sửa" }));
  await waitFor(() => {
    expect(options("Tỉnh/Thành phố")).toContain("Tỉnh Quảng Bình");
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
  expect(
    await screen.findByText("Tiệm chỉ giao hàng trong tỉnh Quảng Bình cũ."),
  ).toBeInTheDocument();
  expect(calls("PUT")).toHaveLength(0);
  fireEvent.change(field("Tỉnh/Thành phố"), { target: { value: "Tỉnh Quảng Bình" } });
  await waitFor(() => {
    expect(options("Quận/Huyện")).toContain("Huyện Bố Trạch");
  });
  expect(field("Quận/Huyện")).toHaveValue("");
});

it("turns the lists into text fields when the names cannot be read", async () => {
  areas = {};
  await openNewForm();
  // The page reads the lists a second time before it gives up.
  await waitFor(
    () => {
      expect(field("Phường/Xã").tagName).toBe("INPUT");
    },
    { timeout: 4000 },
  );
  for (const label of ["Tỉnh/Thành phố", "Quận/Huyện", "Phường/Xã"]) {
    fireEvent.change(field(label), { target: { value: "Tự nhập" } });
    expect(field(label)).toHaveValue("Tự nhập");
  }
});

it("matches a saved name only with one area", () => {
  const cities = [
    { code: 1, name: "Thành phố Cao Lãnh" },
    { code: 2, name: "Huyện Cao Lãnh" },
    { code: 3, name: "Quận 1" },
    { code: 4, name: "Quận 10" },
  ];
  expect(findArea(cities, "Cao Lãnh")).toBeUndefined();
  expect(findArea(cities, "Huyện Cao Lãnh")?.code).toBe(2);
  expect(findArea(cities, "quan 1")?.code).toBe(3);
  expect(findArea(undefined, "Quận 1")).toBeUndefined();
});
