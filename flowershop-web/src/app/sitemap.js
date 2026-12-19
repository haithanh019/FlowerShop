import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { readCatalogEntries } from "@/features/catalog/catalog-server";
import { getSiteOrigin } from "@/lib/seo/site-url";

const STATIC_PATHS = ["/", "/products", "/categories", "/support", "/policies"];
// Crawlers must not be able to make the Backend list the whole catalog on every request.
// The Backend URL argument is part of the cache key, so another Backend never reuses these entries.
const getCatalogEntries = unstable_cache(
  (_backendUrl) => readCatalogEntries(),
  ["sitemap-catalog"],
  {
    revalidate: 3600,
  },
);

export default async function sitemap() {
  await connection();
  const origin = getSiteOrigin();
  if (!origin) return [];

  // A Backend failure fails the request, so crawlers retry instead of reading a partial sitemap.
  const entries = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...(await getCatalogEntries(process.env.BACKEND_API_URL)),
  ];
  return entries.map(({ path, ...entry }) => ({ url: `${origin}${path}`, ...entry }));
}
