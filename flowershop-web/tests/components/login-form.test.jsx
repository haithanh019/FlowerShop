import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import LoginForm from "@/features/auth/login-form";
import { requestLogin } from "@/features/auth/login-client";
import { ApiError } from "@/lib/api/api-error";

vi.mock("@/features/auth/login-client", () => ({ requestLogin: vi.fn() }));
beforeEach(() => {
  vi.mocked(requestLogin).mockReset();
});
const email = () => screen.getByLabelText(/^Email\s*\*?$/);
const password = () => screen.getByLabelText(/^Mật khẩu\s*\*?$/);
const submit = () => screen.getByRole("button", { name: "Đăng nhập", exact: true });
function fill() {
  fireEvent.change(email(), { target: { value: " TEST@EXAMPLE.COM " } });
  fireEvent.change(password(), { target: { value: " pass " } });
}
it("validates empty fields without calling login", async () => {
  render(<LoginForm />);
  fireEvent.click(submit());
  await waitFor(() => expect(email()).toHaveAttribute("aria-invalid", "true"));
  expect(password()).toHaveAttribute("aria-invalid", "true");
  expect(requestLogin).not.toHaveBeenCalled();
});
it("preserves password and uses current-password autocomplete", () => {
  render(<LoginForm />);
  fill();
  expect(password()).toHaveAttribute("autocomplete", "current-password");
  fireEvent.click(screen.getByRole("button", { name: "Hiện mật khẩu" }));
  expect(password()).toHaveAttribute("type", "text");
  expect(password()).toHaveValue(" pass ");
});
it("submits normalized credentials, then empties and locks the form until the next page opens", async () => {
  vi.mocked(requestLogin).mockResolvedValue(true);
  render(<LoginForm />);
  fill();
  fireEvent.click(submit());
  await waitFor(() => expect(password()).toHaveValue(""));
  expect(requestLogin).toHaveBeenCalledExactlyOnceWith({
    email: "test@example.com",
    password: " pass ",
  });
  expect(submit()).toBeDisabled();
});
it("shows a safe 401 error and allows correction", async () => {
  vi.mocked(requestLogin).mockRejectedValue(
    new ApiError({ status: 401, code: "INVALID_CREDENTIALS" }),
  );
  render(<LoginForm />);
  fill();
  fireEvent.click(submit());
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Email hoặc mật khẩu không chính xác.",
  );
  expect(submit()).toBeEnabled();
});
it("blocks repeated submission while a request is pending", async () => {
  let finish;
  vi.mocked(requestLogin).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<LoginForm />);
  fill();
  fireEvent.click(submit());
  await waitFor(() => expect(submit()).toBeDisabled());
  fireEvent.click(submit());
  expect(requestLogin).toHaveBeenCalledTimes(1);
  finish(true);
  await waitFor(() => expect(password()).toHaveValue(""));
  expect(submit()).toBeDisabled();
});
