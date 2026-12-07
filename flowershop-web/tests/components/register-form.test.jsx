import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RegisterForm from "@/features/auth/register-form";
import { requestRegistration } from "@/features/auth/register-client";
import { ApiError } from "@/lib/api/api-error";

vi.mock("@/features/auth/register-client", () => ({ requestRegistration: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
});
const byLabel = (label) => screen.getByLabelText(new RegExp(`^${label}\\s*\\*?$`));

function fill() {
  for (const [label, value] of [
    ["Họ và tên", "  Nguyễn Văn A  "],
    ["Email", "  TEST@EXAMPLE.COM  "],
    ["Mật khẩu", " Pass1234 "],
    ["Xác nhận mật khẩu", " Pass1234 "],
  ]) {
    fireEvent.change(byLabel(label), { target: { value } });
  }
}
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Đăng ký", exact: true }));

describe("RegisterForm", () => {
  it("shows validation errors without an API call", async () => {
    render(<RegisterForm />);
    submit();
    await waitFor(() => expect(byLabel("Họ và tên")).toHaveAttribute("aria-invalid", "true"));
    expect(requestRegistration).not.toHaveBeenCalled();
  });
  it("toggles password visibility without submitting", () => {
    render(<RegisterForm />);
    const password = byLabel("Mật khẩu");
    expect(password).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Hiện mật khẩu", exact: true }));
    expect(password).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Ẩn mật khẩu", exact: true }));
    expect(password).toHaveAttribute("type", "password");
    expect(requestRegistration).not.toHaveBeenCalled();
  });
  it("submits normalized data once and shows a login link without an active session", async () => {
    requestRegistration.mockResolvedValue(true);
    render(<RegisterForm />);
    fill();
    submit();
    expect(await screen.findByRole("status")).toHaveTextContent("Đăng ký thành công");
    expect(requestRegistration).toHaveBeenCalledExactlyOnceWith({
      fullName: "Nguyễn Văn A",
      email: "test@example.com",
      password: " Pass1234 ",
      confirmPassword: " Pass1234 ",
    });
    expect(screen.queryByLabelText(/^Mật khẩu\s*\*?$/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login");
  });
  it("maps duplicate email to the email field", async () => {
    requestRegistration.mockRejectedValue(
      new ApiError({ status: 409, code: "EMAIL_ALREADY_REGISTERED" }),
    );
    render(<RegisterForm />);
    fill();
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Email này đã được đăng ký.");
    expect(byLabel("Email")).toHaveAttribute("aria-invalid", "true");
  });
  it("locks repeated submissions and displays only a safe error", async () => {
    let reject;
    requestRegistration.mockImplementation(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    );
    render(<RegisterForm />);
    fill();
    submit();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Đăng ký", exact: true })).toBeDisabled(),
    );
    submit();
    expect(requestRegistration).toHaveBeenCalledTimes(1);
    reject(new Error("private details"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Đã xảy ra lỗi.");
    expect(screen.queryByText("private details")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Đăng ký", exact: true })).toBeEnabled(),
    );
  });
});
