import { QueryClient } from "@tanstack/react-query";
import { expect, it } from "vitest";
import { clearPrivateCache, PRIVATE_QUERY_KEY } from "@/lib/query/private-cache";
import { SESSION_QUERY_KEY } from "@/features/auth/session-client";

it("removes all private query and mutation records but preserves public and session caches", async () => {
  const client = new QueryClient();
  const privateKey = [...PRIVATE_QUERY_KEY, "profile"];
  const publicKey = ["public-api", "products.list"];
  client.setQueryData(privateKey, { private: true });
  client.setQueryData(publicKey, { public: true });
  client.setQueryData(SESSION_QUERY_KEY, { authenticated: true });
  const mutations = client.getMutationCache();
  mutations.build(client, { mutationKey: [...PRIVATE_QUERY_KEY, "update"] });
  const publicMutation = mutations.build(client, { mutationKey: ["public-example"] });
  try {
    await clearPrivateCache(client);
    expect(client.getQueryData(privateKey)).toBeUndefined();
    expect(client.getQueryData(publicKey)).toEqual({ public: true });
    expect(client.getQueryData(SESSION_QUERY_KEY)).toEqual({ authenticated: true });
    expect(mutations.getAll()).toEqual([publicMutation]);
  } finally {
    client.clear();
  }
});
it("cancels an in-flight private query before removing its cache entry", async () => {
  const client = new QueryClient();
  const key = [...PRIVATE_QUERY_KEY, "pending"];
  let aborted = false;
  const pending = client
    .fetchQuery({
      queryKey: key,
      queryFn: ({ signal }) =>
        new Promise((resolve) => {
          signal.addEventListener(
            "abort",
            () => {
              aborted = true;
              resolve(null);
            },
            { once: true },
          );
        }),
    })
    .catch(() => null);
  try {
    await clearPrivateCache(client);
    await pending;
    expect(aborted).toBe(true);
    expect(client.getQueryState(key)).toBeUndefined();
  } finally {
    client.clear();
  }
});
