import { afterEach, expect, it, vi } from "vitest";
import { getProductPhotoQueryOptions } from "@/features/products/product-image-service";

const id = (number) => `30000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

afterEach(() => {
  vi.unstubAllGlobals();
});

it("asks for at most three photos at a time, also after failures and cancelled cards", async () => {
  let open = 0;
  let most = 0;
  let calls = 0;
  vi.stubGlobal("fetch", async () => {
    open += 1;
    calls += 1;
    most = Math.max(most, open);
    await new Promise((resolve) => setTimeout(resolve, 5));
    open -= 1;
    return calls % 4 ? Response.json([]) : Response.json({}, { status: 500 });
  });
  const results = await Promise.allSettled(
    Array.from({ length: 12 }, (_, number) => {
      const { queryFn } = getProductPhotoQueryOptions(id(number));
      return queryFn({ signal: number === 5 ? AbortSignal.abort() : new AbortController().signal });
    }),
  );
  expect(most).toBe(3);
  expect(calls).toBe(11);
  expect(results.filter(({ status }) => status === "rejected")).toHaveLength(3);
});

it("chooses the main photo, then the first one", () => {
  const { select } = getProductPhotoQueryOptions(id(1));
  const images = [
    { url: "a", isPrimary: false },
    { url: "b", isPrimary: true },
  ];
  expect(select(images)).toBe("b");
  expect(select(images.slice(0, 1))).toBe("a");
  expect(select([])).toBeUndefined();
});
