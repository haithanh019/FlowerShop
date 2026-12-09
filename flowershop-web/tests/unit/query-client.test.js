// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createQueryClient } from "@/lib/query/query-client";

describe("query client defaults", () => {
  it("defines an explicit read-cache and refetch policy", () => {
    const client = createQueryClient();
    expect(client.getDefaultOptions().queries).toMatchObject({
      staleTime: 30_000,
      gcTime: 300_000,
      retry: false,
      retryOnMount: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    });
  });

  it("does not retry mutations or queue them waiting for online state", () => {
    expect(createQueryClient().getDefaultOptions().mutations).toMatchObject({
      retry: false,
      networkMode: "always",
    });
  });

  it("creates isolated caches", () => {
    const first = createQueryClient();
    const second = createQueryClient();
    try {
      first.setQueryData(["test"], { value: 1 });
      expect(second.getQueryData(["test"])).toBeUndefined();
    } finally {
      first.clear();
      second.clear();
    }
  });
});
