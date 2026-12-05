import { render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import QueryProvider from "@/providers/query-provider";
import { createQueryClient } from "@/lib/query/query-client";
import { usePublicQuery } from "@/hooks/use-public-query";

function CacheProbe({ label }) {
  const client = useQueryClient();
  return (
    <p>
      {label}: {client.getDefaultOptions().queries.staleTime}
    </p>
  );
}

function ProductProbe() {
  const query = usePublicQuery("products.list");
  if (query.isPending) return <p>Loading</p>;
  if (query.isError) return <p role="alert">{query.error.message}</p>;
  return <p>{query.data.value.length} products</p>;
}

afterEach(() => vi.unstubAllGlobals());

describe("query provider and hook", () => {
  it("exposes the configured query client to descendants", () => {
    render(
      <QueryProvider>
        <CacheProbe label="Cache" />
      </QueryProvider>,
    );
    expect(screen.getByText("Cache: 30000")).toBeVisible();
  });

  it("preserves the browser cache through rerender", () => {
    const observe = vi.fn();
    function Probe({ label }) {
      const client = useQueryClient();
      useEffect(() => {
        observe(client, label);
      }, [client, label]);
      return null;
    }
    const view = render(
      <QueryProvider>
        <Probe label="first" />
      </QueryProvider>,
    );
    const initial = observe.mock.calls[0][0];
    view.rerender(
      <QueryProvider>
        <Probe label="second" />
      </QueryProvider>,
    );
    expect(observe).toHaveBeenLastCalledWith(initial, "second");
  });

  it("loads public query data through the hook", async () => {
    const client = createQueryClient();
    const fetchMock = vi.fn(async () => Response.json({ value: [{ Id: "test" }] }));
    vi.stubGlobal("fetch", fetchMock);
    const view = render(
      <QueryClientProvider client={client}>
        <ProductProbe />
      </QueryClientProvider>,
    );
    try {
      expect(await screen.findByText("1 products")).toBeVisible();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      view.unmount();
      client.clear();
    }
  });
});
