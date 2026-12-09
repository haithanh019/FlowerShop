export function isActivePath(pathname, href) {
  return pathname === href || (href !== "/" && pathname?.startsWith(`${href}/`) === true);
}

// Single URL parameter; repeated or invalid query values are not search terms.
export function normalizeSearchTerm(value) {
  return typeof value === "string" ? value.trim().slice(0, 250).trim() : "";
}
