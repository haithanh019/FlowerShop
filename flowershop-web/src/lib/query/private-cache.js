// Every future authenticated query AND mutation must use this key prefix.
export const PRIVATE_QUERY_KEY = Object.freeze(["private-api"]);

// Scoped by account, so two customers on one device can never share an entry.
export function privateQueryKey(accountId, ...parts) {
  if (typeof accountId !== "string" || !accountId) throw new TypeError("An account is required");
  return Object.freeze([...PRIVATE_QUERY_KEY, accountId, ...parts]);
}

export async function clearPrivateCache(client) {
  const filters = { queryKey: PRIVATE_QUERY_KEY };
  const cancellation = client.cancelQueries(filters);
  client.removeQueries(filters);
  const mutations = client.getMutationCache();
  for (const mutation of mutations.findAll({ mutationKey: PRIVATE_QUERY_KEY })) {
    mutations.remove(mutation);
  }
  // Removing mutation records does not undo a mutation already sent to the backend.
  await cancellation;
}
