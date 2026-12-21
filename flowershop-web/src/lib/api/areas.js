import { bffFailure } from "./bff-response";

// The same open service and version as VietnamProvincesApi in the Backend settings: provinces,
// districts and wards, the three parts of an address in the Backend.
const DEFAULT_URL = "https://provinces.open-api.vn/api/v1/";
const CODE = /^\d{1,5}$/;
const DAY_SECONDS = 86_400;

function getTarget(params) {
  const [[level, code] = [], ...rest] = [...params];
  if (level === undefined) return { path: "?depth=1", select: (data) => data };
  if (rest.length || !CODE.test(code)) return null;
  if (level === "province") return { path: `p/${code}?depth=2`, select: (data) => data.districts };
  if (level === "district") return { path: `d/${code}?depth=2`, select: (data) => data.wards };
  return null;
}

// The browser never calls the service itself, so it learns nothing about the customers. The answer
// is kept for a day, because the names almost never change.
export async function handleAreas(request, baseUrl = DEFAULT_URL) {
  const target = getTarget(new URL(request.url).searchParams);
  if (!target) return bffFailure("INVALID_QUERY", 400);
  try {
    const response = await fetch(new URL(target.path, baseUrl), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: DAY_SECONDS },
    });
    if (!response.ok) throw new Error("Unexpected answer");
    const areas = target.select(await response.json()).map(({ code, name }) => ({ code, name }));
    return Response.json(areas, { headers: { "Cache-Control": `public, max-age=${DAY_SECONDS}` } });
  } catch {
    return bffFailure("BACKEND_UNAVAILABLE", 502);
  }
}
