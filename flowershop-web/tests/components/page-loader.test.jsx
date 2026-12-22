import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PageLoader, { trackTask } from "@/components/layouts/page-loader";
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
const cover = () => screen.queryByRole("progressbar", { name: "Đang tải trang" });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("covers the page until every part has its data and shows the finished share", async () => {
  show();
  await pass(1500);
  // The page and the session were done, 2 of 3, before the read of the part was known. The bar
  // does not go back to 2 of 4 and waits for the read and the look for pictures.
  expect(cover()).toHaveAttribute("aria-valuenow", "67");
  expect(screen.getByText("Đang tải trang... 67%")).toBeInTheDocument();
  await act(async () => answer("data"));
  await pass(200);
  await pass(400);
  expect(cover()).not.toBeInTheDocument();
});

it("opens the page after a while when a part never answers, and keeps a line at the top", async () => {
  const { container } = show();
  await pass(2600);
  await pass(400);
  expect(cover()).not.toBeInTheDocument();
  expect(container.querySelector("[data-page-progress]")).toBeInTheDocument();
  await act(async () => answer("data"));
  await pass(50);
  expect(container.querySelector("[data-page-progress]")).not.toBeInTheDocument();
});

it("counts each task once and never moves the bar back", () => {
  let state = trackTask({ tasks: new Map([["page", true]]), shown: 0 }, { key: "a", done: false });
  expect(state.shown).toBe(0.5);
  state = trackTask(state, { key: "b", done: false });
  expect(state.shown).toBe(0.5);
  expect(trackTask(state, { key: "a", done: false })).toBe(state);
  expect(trackTask(state, { key: "unknown", done: true })).toBe(state);
  state = trackTask(trackTask(state, { key: "a", done: true }), { key: "b", done: true });
  expect(state.shown).toBe(1);
  expect(trackTask(state, { key: "a", done: false })).toBe(state);
  expect(trackTask(state, { key: "c", done: false })).toMatchObject({ shown: 1, share: 0.75 });
  expect(trackTask(state, {})).toEqual({ tasks: new Map(), shown: 0, share: 0 });
});

it("starts the line of a later page at the share of its own reads", async () => {
  const client = createQueryClient();
  const { container } = render(
    <QueryClientProvider client={client}>
      <PageLoader />
    </QueryClientProvider>,
  );
  await pass(100);
  await pass(200);
  expect(container.querySelector("[data-page-loader]")).not.toBeInTheDocument();
  let finish;
  act(() => {
    void client.fetchQuery({
      queryKey: ["later"],
      queryFn: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    });
  });
  await pass(10);
  const bar = container.querySelector("[data-page-progress] > div");
  expect(bar).toHaveStyle({ transform: "scaleX(0)" });
  await act(async () => finish("data"));
  await pass(10);
  expect(container.querySelector("[data-page-progress]")).not.toBeInTheDocument();
});
