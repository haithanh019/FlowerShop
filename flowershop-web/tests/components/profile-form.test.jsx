import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProfileForm from "@/features/profile/profile-form";
import { profileSchema } from "@/features/profile/profile.schema";
import { getProfileQueryOptions, mapProfile } from "@/features/profile/profile-service";
import { clearPrivateCache } from "@/lib/query/private-cache";
import { createQueryClient } from "@/lib/query/query-client";

const accountId = "10000000-0000-4000-8000-000000000001";
const refreshSession = vi.hoisted(() => vi.fn());
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => ({ refreshSession }) }));
vi.mock("@/lib/ui/notify", () => ({ notify: vi.fn() }));

const profile = {
  userId: accountId,
  fullName: "Nguyễn An",
  email: "an@example.test",
  phoneNumber: "0912 345 678",
  isEmailVerified: false,
  createdAtUtc: "2026-12-01T08:30:00Z",
  updatedAtUtc: null,
};
const failure = (status, code, fields) => Response.json({ status, code, fields }, { status });
let getProfile;
let putProfile;

beforeEach(() => {
  refreshSession.mockReset();
  getProfile = () => Response.json(profile);
  putProfile = (body) => Response.json({ ...profile, ...body });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path, { method, body }) =>
      method === "PUT" ? putProfile(JSON.parse(body)) : getProfile(),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderForm() {
  const client = createQueryClient();
  render(
    <QueryClientProvider client={client}>
      <ProfileForm accountId={accountId} />
    </QueryClientProvider>,
  );
  return client;
}
const nameInput = () => screen.findByLabelText(/^Họ và tên/);
const save = () => screen.getByRole("button", { name: "Lưu thay đổi" });
const puts = () => fetch.mock.calls.filter(([, init]) => init.method === "PUT");

it("validates like the Backend and turns a blank phone into null", () => {
  const parse = (fullName, phoneNumber) => profileSchema.safeParse({ fullName, phoneNumber });
  expect(parse("  Nguyễn An ", "  ").data).toEqual({ fullName: "Nguyễn An", phoneNumber: null });
  expect(parse("An", "+84 (912) 345-678").success).toBe(true);
  for (const [name, phone] of [
    ["", ""],
    ["A", ""],
    ["A".repeat(151), ""],
    ["An", "123456"],
    ["An", "09x2345678"],
    ["An", "0".repeat(21)],
  ]) {
    expect(parse(name, phone).success, `${name}|${phone}`).toBe(false);
  }
});

it("rejects a malformed profile and drops fields the page does not need", () => {
  expect(mapProfile(profile)).toEqual({
    fullName: "Nguyễn An",
    email: "an@example.test",
    phoneNumber: "0912 345 678",
    isEmailVerified: false,
    createdAt: profile.createdAtUtc,
  });
  for (const broken of [
    null,
    { ...profile, email: "" },
    { ...profile, isEmailVerified: "yes" },
    { ...profile, phoneNumber: 1 },
  ]) {
    expect(() => mapProfile(broken)).toThrow(TypeError);
  }
});

it("saves only edited, valid values for the account of the page", async () => {
  renderForm();
  const input = await nameInput();
  expect(screen.getByText("an@example.test")).toBeInTheDocument();
  expect(screen.getByText("Chưa xác minh")).toBeInTheDocument();
  expect(screen.getByText("Khách hàng từ 01/12/2026")).toBeInTheDocument();
  expect(save()).toBeDisabled();

  fireEvent.change(input, { target: { value: " " } });
  fireEvent.click(save());
  expect(await screen.findByText("Vui lòng nhập họ và tên.")).toBeInTheDocument();
  expect(puts()).toHaveLength(0);

  fireEvent.change(input, { target: { value: " Trần Bình " } });
  fireEvent.click(save());
  await waitFor(() => {
    expect(input).toHaveValue("Trần Bình");
  });
  expect(puts()).toHaveLength(1);
  const [path, init] = puts()[0];
  expect(path).toBe("/api/private/profile.update");
  expect(init.headers["X-FlowerShop-Account"]).toBe(accountId);
  expect(JSON.parse(init.body)).toEqual({ fullName: "Trần Bình", phoneNumber: "0912 345 678" });
  await waitFor(() => {
    expect(save()).toBeDisabled();
  });
});

it("keeps the input and marks the field when the Backend rejects it", async () => {
  putProfile = () => failure(400, "VALIDATION_FAILED", ["phoneNumber"]);
  renderForm();
  fireEvent.change(await nameInput(), { target: { value: "Trần Bình" } });
  fireEvent.click(save());
  expect(await screen.findByText(/Vui lòng kiểm tra lại thông tin đã nhập/)).toBeInTheDocument();
  expect(screen.getByLabelText("Số điện thoại")).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByLabelText(/^Họ và tên/)).toHaveValue("Trần Bình");
});

it("rechecks the session when a private request says it ended", async () => {
  getProfile = () => failure(401, "SESSION_REQUIRED");
  renderForm();
  expect(await screen.findByText(/Phiên đăng nhập đã hết hạn/)).toBeInTheDocument();
  expect(refreshSession).toHaveBeenCalledTimes(1);
});

it("does not restore private data when a save finishes after logout", async () => {
  let finish;
  putProfile = (body) =>
    new Promise((resolve) => {
      finish = () => {
        resolve(Response.json({ ...profile, ...body }));
      };
    });
  const client = renderForm();
  fireEvent.change(await nameInput(), { target: { value: "Trần Bình" } });
  fireEvent.click(save());
  await waitFor(() => {
    expect(finish).toBeTypeOf("function");
  });
  getProfile = () => new Promise(() => {});
  await clearPrivateCache(client);
  finish();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(client.getQueryData(getProfileQueryOptions(accountId).queryKey)).toBeUndefined();
});

it("undoes an unsaved change", async () => {
  renderForm();
  fireEvent.change(await nameInput(), { target: { value: "Trần Bình" } });
  fireEvent.click(await screen.findByRole("button", { name: "Hoàn tác" }));
  expect(await nameInput()).toHaveValue("Nguyễn An");
  expect(save()).toBeDisabled();
});

it("sends the mail for a new password to the address of the account, once", async () => {
  renderForm();
  await nameInput();
  getProfile = () => Response.json({ done: true });
  fireEvent.click(screen.getByRole("button", { name: "Đổi mật khẩu" }));
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Đã gửi mail" })).toBeDisabled();
  });
  const [path, init] = fetch.mock.calls.at(-1);
  expect(path).toBe("/api/auth/forgot-password");
  expect(JSON.parse(init.body)).toEqual({ email: "an@example.test" });
});
