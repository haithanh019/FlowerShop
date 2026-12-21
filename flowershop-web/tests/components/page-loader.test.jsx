import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageLoader from "@/components/layouts/page-loader";
import { createQueryClient } from "@/lib/query/query-client";

const auth = vi.hoisted(() => ({ status: "guest" }));
vi.mock("@/providers/auth-provider", () => ({ useAuth: () => auth }));

let answer;

function Part() {
  useQuery({
    queryKey: ["part"],
    queryFn: () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  });
  return null;
}
const show = () =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <PageLoader />
      <Part />
    </QueryClientProvider>,
  );
const pass = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));
const cover = () => screen.queryByText("Đang tải trang...");

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("covers the page until every part has its data", async () => {
  show();
  await pass(2000);
  expect(cover()).toBeInTheDocument();
  await act(async () => answer("data"));
  await pass(200);
  await pass(400);
  expect(cover()).not.toBeInTheDocument();
});

it("opens the page after a while when a part never answers, and keeps a line at the top", async () => {
  const { container } = show();
  await pass(5400);
  await pass(400);
  expect(cover()).not.toBeInTheDocument();
  expect(container.querySelector("[data-page-progress]")).toBeInTheDocument();
  await act(async () => answer("data"));
  await pass(50);
  expect(container.querySelector("[data-page-progress]")).not.toBeInTheDocument();
});
