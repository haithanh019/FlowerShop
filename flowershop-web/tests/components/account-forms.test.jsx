import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { requestAccountAction } from "@/features/auth/account-client";
import ForgotPasswordForm from "@/features/auth/forgot-password-form";
import ResetPasswordForm from "@/features/auth/reset-password-form";
import VerifyEmail from "@/features/auth/verify-email";
import { ApiError } from "@/lib/api/api-error";

vi.mock("@/features/auth/account-client", () => ({ requestAccountAction: vi.fn() }));

const code = "Ab-_".repeat(10) + "xyz";
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.resetAllMocks();
  window.location.hash = "";
});

it("gives the same answer for every email", async () => {
  requestAccountAction.mockResolvedValue(true);
  render(<ForgotPasswordForm />);
  type(/^Email/, " AN@example.com ");
  press("Gửi liên kết");
  expect(await screen.findByRole("status")).toHaveTextContent("Nếu email này có tài khoản");
  expect(requestAccountAction).toHaveBeenCalledExactlyOnceWith("forgot-password", {
    email: "an@example.com",
  });
});

it("changes the password with the code of the link", async () => {
  requestAccountAction.mockRejectedValueOnce(
    new ApiError({ status: 409, code: "ACCOUNT_CODE_INVALID" }),
  );
  window.location.hash = code;
  render(<ResetPasswordForm />);
  type(/^Mật khẩu mới/, "Pass1234");
  type(/^Xác nhận mật khẩu/, "Other1234");
  press("Đổi mật khẩu");
  expect(await screen.findByText("Mật khẩu xác nhận không khớp.")).toBeVisible();
  expect(requestAccountAction).not.toHaveBeenCalled();

  type(/^Xác nhận mật khẩu/, "Pass1234");
  press("Đổi mật khẩu");
  expect(await screen.findByText("Liên kết đã hết hạn hoặc đã được dùng.")).toBeVisible();

  requestAccountAction.mockResolvedValue(true);
  press("Đổi mật khẩu");
  expect(await screen.findByRole("status")).toHaveTextContent("Đã đổi mật khẩu");
  expect(requestAccountAction).toHaveBeenLastCalledWith("reset-password", {
    code,
    password: "Pass1234",
    confirmPassword: "Pass1234",
  });
  expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login");
});

it("explains an incomplete link", () => {
  window.location.hash = "cut-off";
  const { unmount } = render(<ResetPasswordForm />);
  expect(screen.getByRole("alert")).toHaveTextContent("Liên kết không đầy đủ");
  expect(screen.getByRole("link")).toHaveAttribute("href", "/forgot-password");
  unmount();
  render(<VerifyEmail />);
  expect(screen.getByRole("link")).toHaveAttribute("href", "/account");
});

it("uses the verification code only after a press", async () => {
  requestAccountAction.mockResolvedValue(true);
  window.location.hash = code;
  render(<VerifyEmail />);
  await act(async () => {});
  expect(requestAccountAction).not.toHaveBeenCalled();
  press("Xác minh email");
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("đã được xác minh"));
  expect(requestAccountAction).toHaveBeenCalledExactlyOnceWith("verify-email", { code });
});
