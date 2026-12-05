import { requestPublicApi } from "../api/public-client";
import { buildPublicBffPath, buildQuery, isPublicReadEndpoint } from "../api/request-path";

export function publicEndpointKey(key) {
  if (!isPublicReadEndpoint(key)) throw new Error("Endpoint is not enabled in the public BFF");
  return Object.freeze(["public-api", key]);
}

// Snapshot request inputs and canonicalize query parameter order before caching.
export function publicQueryOptions(key, { params = {}, query = {} } = {}) {
  const prefix = publicEndpointKey(key);
  buildPublicBffPath(key, params, query);
  const routeParams = Object.freeze({ ...params });
  const search = new URLSearchParams(buildQuery(key, query));
  search.sort();
  const queryParams = Object.freeze(Object.fromEntries(search));
  const path = buildPublicBffPath(key, routeParams, queryParams);

  return {
    queryKey: Object.freeze([...prefix, path]),
    queryFn: async ({ signal }) => {
      const { data } = await requestPublicApi(key, {
        params: routeParams,
        query: queryParams,
        signal,
      });
      return data;
    },
  };
}

// Invalidate only the selected endpoint family after a confirmed successful mutation.
export function invalidatePublicEndpoint(client, key) {
  return client.invalidateQueries({ queryKey: publicEndpointKey(key) });
}
