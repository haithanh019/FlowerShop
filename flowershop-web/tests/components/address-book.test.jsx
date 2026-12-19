import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AddressBook from "@/features/addresses/address-book";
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
  ward: "Bến Nghé",
  district: "Quận 1",
  province: "TP. Hồ Chí Minh",
  countryCode: "VN",
  postalCode: null,
  isDefault: number === 1,
  createdAtUtc: "2026-12-01T08:30:00Z",
  updatedAtUtc: null,
  ...overrides,
});
const failure = (status, code, fields) => Response.json({ status, code, fields }, { status });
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
  list = [address(1), address(2)];
  write = () => new Response(null, { status: 204 });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method }) => (method === "GET" ? Response.json(list) : write())),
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
  write = () => Response.json(address(2, { ward: "Đa Kao" }));
  renderBook();
  fireEvent.click(within(await actions(2)).getByRole("button", { name: "Sửa" }));
  expect(screen.getByLabelText(/^Tên người nhận/)).toHaveValue("Người nhận 2");
  fireEvent.change(screen.getByLabelText(/^Phường\/Xã/), { target: { value: "Đa Kao" } });
  list = [address(1), address(2, { ward: "Đa Kao" })];
  fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
  expect(await screen.findByText(/2 Lê Lợi, Đa Kao/)).toBeInTheDocument();
  const [path, init] = calls("PUT")[0];
  expect(path).toBe(`/api/private/addresses.update/${address(2).addressId}`);
  const body = JSON.parse(init.body);
  expect(body).toMatchObject({ ward: "Đa Kao", postalCode: null });
  expect(body).not.toHaveProperty("isDefault");
  expect(body).not.toHaveProperty("id");
  expect(calls("GET")).toHaveLength(2);
});

it("keeps the form open with its input when saving fails", async () => {
  write = () => failure(400, "VALIDATION_FAILED", ["district"]);
  renderBook();
  fireEvent.click(within(await actions(2)).getByRole("button", { name: "Sửa" }));
  fireEvent.change(screen.getByLabelText(/^Quận\/Huyện/), { target: { value: "Quận 9" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
  expect(await screen.findByText(/Vui lòng kiểm tra lại thông tin đã nhập/)).toBeInTheDocument();
  expect(screen.getByLabelText(/^Quận\/Huyện/)).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByLabelText(/^Quận\/Huyện/)).toHaveValue("Quận 9");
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
