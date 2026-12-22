import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import AuthProvider, { useAuth } from "@/providers/auth-provider";
import { requestSession } from "@/features/auth/session-client";
import CustomerHeader from "@/components/layouts/customer-header";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("q=hoa+lan"),
  usePathname: () => "/",
}));
vi.mock("@/features/auth/session-client", async (importOriginal) => ({
  ...(await importOriginal()),
  requestSession: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(requestSession).mockReset();
});
const guest = { authenticated: false };
const active = (role) => ({
  authenticated: true,
  accountId: "10000000-0000-4000-8000-000000000001",
  role,
  expiresAtUtc: new Date(Date.now() + 600_000).toISOString(),
});
function Probe() {
  const { status, session, refreshSession } = useAuth();
  return (
    <>
      <p data-testid="auth-status">{status}</p>
      <p data-testid="auth-role">{session?.role ?? "none"}</p>
      <button
        type="button"
        onClick={() => {
          void refreshSession();
        }}
      >
        Refresh session
      </button>
    </>
  );
}
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Probe />
        <CustomerHeader />
      </AuthProvider>
    </QueryClientProvider>,
  );
}
function openMenu() {
  screen.getByLabelText("Tài khoản").closest("details").open = true;
}
it("loads a guest session and keeps registration and login links", async () => {
  vi.mocked(requestSession).mockResolvedValue(guest);
  setup();
  await waitFor(() => expect(screen.getByTestId("auth-status")).toHaveTextContent("guest"));
  openMenu();
  expect(screen.getByText("Đăng nhập")).toHaveAttribute("href", "/login");
  expect(screen.getByText("Đăng ký")).toHaveAttribute("href", "/register");
});
it("shows customer navigation only after session verification", async () => {
  vi.mocked(requestSession).mockResolvedValue(active("Customer"));
  setup();
  await waitFor(() => expect(screen.getByTestId("auth-role")).toHaveTextContent("Customer"));
  openMenu();
  expect(screen.getByRole("link", { name: "Tài khoản" })).toHaveAttribute("href", "/account");
  expect(screen.queryByText("Quản trị cửa hàng")).not.toBeInTheDocument();
});
it("refreshes session after an identity change and drops stale customer navigation", async () => {
  vi.mocked(requestSession)
    .mockResolvedValueOnce(active("Customer"))
    .mockResolvedValueOnce(active("Admin"));
  setup();
  await waitFor(() => expect(screen.getByTestId("auth-role")).toHaveTextContent("Customer"));
  fireEvent.click(screen.getByRole("button", { name: "Refresh session" }));
  await waitFor(() => expect(screen.getByTestId("auth-role")).toHaveTextContent("Admin"));
  openMenu();
  expect(screen.getByText("Quản trị cửa hàng")).toHaveAttribute("href", "/admin");
  expect(screen.queryByText("Tài khoản khách hàng")).not.toBeInTheDocument();
});
it("does not present a role when session verification is unavailable", async () => {
  vi.mocked(requestSession).mockRejectedValue(new Error("private"));
  setup();
  await waitFor(() => expect(screen.getByTestId("auth-status")).toHaveTextContent("unavailable"));
  openMenu();
  expect(screen.getByText("Không thể kiểm tra phiên.")).toBeInTheDocument();
  expect(screen.getByTestId("auth-role")).toHaveTextContent("none");
  expect(screen.queryByText("private")).not.toBeInTheDocument();
});

it("drops a previously verified admin role when a later session check fails", async () => {
  vi.mocked(requestSession)
    .mockResolvedValueOnce(active("Admin"))
    .mockRejectedValueOnce(new Error("private"));
  setup();
  await waitFor(() => expect(screen.getByTestId("auth-role")).toHaveTextContent("Admin"));
  fireEvent.click(screen.getByRole("button", { name: "Refresh session" }));
  await waitFor(() => expect(screen.getByTestId("auth-status")).toHaveTextContent("unavailable"));
  expect(screen.getByTestId("auth-role")).toHaveTextContent("none");
  openMenu();
  expect(screen.queryByText("Quản trị cửa hàng")).not.toBeInTheDocument();
});
