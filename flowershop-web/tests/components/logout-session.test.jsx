import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import AuthProvider, { useAuth } from "@/providers/auth-provider";
import { requestSession } from "@/features/auth/session-client";
import { requestLogout } from "@/features/auth/logout-client";
import { SESSION_CHANGE_KEY } from "@/features/auth/session-events";
import { PRIVATE_QUERY_KEY } from "@/lib/query/private-cache";
import { ApiError } from "@/lib/api/api-error";

vi.mock("@/features/auth/session-client", async (importOriginal) => ({
  ...(await importOriginal()),
  requestSession: vi.fn(),
}));
vi.mock("@/features/auth/logout-client", () => ({ requestLogout: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
});

const active = () => ({
  authenticated: true,
  accountId: "10000000-0000-4000-8000-000000000001",
  role: "Admin",
  expiresAtUtc: new Date(Date.now() + 600_000).toISOString(),
});
const privateKey = [...PRIVATE_QUERY_KEY, "profile"];
function Probe() {
  const { status, loggingOut, logout } = useAuth();
  return (
    <>
      <p data-testid="state">{status}</p>
      <p data-testid="busy">{String(loggingOut)}</p>
      <button
        type="button"
        onClick={() => {
          void logout().catch(() => {});
        }}
      >
        Logout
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
      </AuthProvider>
    </QueryClientProvider>,
  );
  return client;
}
async function waitActive() {
  await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent(/^authenticated$/));
}

it("deduplicates logout, then evicts private data and clears identity", async () => {
  vi.mocked(requestSession).mockResolvedValue(active());
  let finish;
  vi.mocked(requestLogout).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const client = setup();
  await waitActive();
  client.setQueryData(privateKey, { secret: true });
  try {
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));
    expect(requestLogout).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("busy")).toHaveTextContent("true");
  } finally {
    // Never leave a deferred mock unresolved, even if an assertion fails.
    await act(async () => {
      finish?.();
    });
  }
  await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent(/^guest$/));
  expect(client.getQueryData(privateKey)).toBeUndefined();
  expect(window.localStorage.getItem(SESSION_CHANGE_KEY)).toBeNull();
});
it("retains verified identity and releases the logout lock on explicit rejection", async () => {
  vi.mocked(requestSession).mockResolvedValue(active());
  vi.mocked(requestLogout).mockRejectedValue(
    new ApiError({ status: 403, code: "AUTH_ORIGIN_REJECTED" }),
  );
  setup();
  await waitActive();
  fireEvent.click(screen.getByRole("button", { name: "Logout" }));
  await waitFor(() => expect(screen.getByTestId("busy")).toHaveTextContent("false"));
  expect(screen.getByTestId("state")).toHaveTextContent(/^authenticated$/);
  fireEvent.click(screen.getByRole("button", { name: "Logout" }));
  await waitFor(() => expect(requestLogout).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByTestId("busy")).toHaveTextContent("false"));
});
it("treats cross-tab storage events as invalidation signals and rechecks the backend", async () => {
  vi.mocked(requestSession)
    .mockResolvedValueOnce(active())
    .mockResolvedValue({ authenticated: false });
  const client = setup();
  await waitActive();
  client.setQueryData(privateKey, { secret: true });
  act(() => {
    window.dispatchEvent(
      new StorageEvent("storage", { key: SESSION_CHANGE_KEY, newValue: "changed" }),
    );
  });
  await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent(/^guest$/));
  expect(requestSession).toHaveBeenCalledTimes(2);
  expect(client.getQueryData(privateKey)).toBeUndefined();
  expect(requestLogout).not.toHaveBeenCalled();
});
it("discards an already expired session returned from a late verification", async () => {
  vi.mocked(requestSession).mockResolvedValue({
    ...active(),
    expiresAtUtc: new Date(Date.now() - 1000).toISOString(),
  });
  setup();
  await waitFor(() => expect(screen.getByTestId("state")).toHaveTextContent(/^guest$/));
  expect(requestLogout).not.toHaveBeenCalled();
});
