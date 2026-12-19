export function isActivePath(pathname, href) {
  return pathname === href || (href !== "/" && pathname?.startsWith(`${href}/`) === true);
}

// Single URL parameter; repeated or invalid query values are not search terms.
// Control characters and lone surrogates (e.g. an emoji cut at the limit) would be rejected by OData.
export function normalizeSearchTerm(value) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFC")
    .trim()
    .slice(0, 250)
    .replace(/[\p{Cc}\p{Cs}]/gu, " ")
    .trim();
}
