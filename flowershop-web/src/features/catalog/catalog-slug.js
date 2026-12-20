import { normalizeSearchTerm } from "@/utils/navigation";

// Next.js passes dynamic segments percent-encoded. null means the value cannot be a stored slug:
// malformed, too long, or containing characters the query builder rejects.
export function parseCatalogSlug(segment) {
  try {
    const slug = decodeURIComponent(segment);
    return slug && normalizeSearchTerm(slug) === slug ? slug : null;
  } catch {
    return null;
  }
}
