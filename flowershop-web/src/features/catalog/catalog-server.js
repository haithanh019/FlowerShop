import "server-only";
import { cache } from "react";
import { getBackendClient } from "@/lib/api/server-client";
import {
  buildCategorySlugQuery,
  getCategoryPageQuery,
  mapCategoryODataCollection,
} from "@/features/categories/category-service";
import {
  buildProductSlugQuery,
  getProductPageQuery,
  mapProductODataCollection,
} from "@/features/products/product-service";

// Page rendering must not wait for the full transport timeout when the Backend hangs.
const PAGE_TIMEOUT_MS = 3000;

async function readCollection(key, query, mapCollection, transportOptions) {
  const { status, data } = await getBackendClient(transportOptions).request(key, { query });
  if (status !== 200) throw new Error("Catalog is unavailable");
  return mapCollection(data);
}

// null: the Backend confirmed there is no such slug. undefined: it could not answer, so the
// browser loads the data again and shows its own error state.
async function findBySlug(...args) {
  try {
    const { items } = await readCollection(...args, { timeoutMs: PAGE_TIMEOUT_MS });
    return items[0] ?? null;
  } catch {
    return undefined;
  }
}

// cache() shares one Backend request between generateMetadata and the page.
export const findProductBySlug = cache((slug) =>
  findBySlug("products.list", buildProductSlugQuery(slug), mapProductODataCollection),
);
export const findCategoryBySlug = cache((slug) =>
  findBySlug("categories.list", buildCategorySlugQuery(slug), mapCategoryODataCollection),
);

async function readAll(key, pageQuery, mapCollection) {
  const all = [];
  for (let page = 1; ; page++) {
    const { items, totalCount } = await readCollection(key, pageQuery(page), mapCollection);
    all.push(...items);
    if (items.length === 0 || all.length >= totalCount) return all;
  }
}

// One page at a time, so a sitemap never sends the Backend a burst of requests.
export async function readCatalogEntries() {
  const categories = await readAll(
    "categories.list",
    getCategoryPageQuery,
    mapCategoryODataCollection,
  );
  const products = await readAll("products.list", getProductPageQuery, mapProductODataCollection);
  return [
    ...categories.map(({ slug, createdAt, updatedAt }) => ({
      path: `/categories/${encodeURIComponent(slug)}`,
      lastModified: updatedAt ?? createdAt,
    })),
    ...products.map(({ slug }) => ({ path: `/products/${encodeURIComponent(slug)}` })),
  ];
}
