// Exact, local destinations only. Extend explicitly when new protected pages are added.
export const ROUTE_ROLES = Object.freeze({
  "/account": "Customer",
  "/cart": "Customer",
  "/checkout": "Customer",
  "/orders": "Customer",
  "/reviews": "Customer",
  "/notifications": "Customer",
  "/messages": "Customer",
  "/admin": "Admin",
  "/admin/categories": "Admin",
  "/admin/products": "Admin",
  "/admin/products/new": "Admin",
  "/admin/orders": "Admin",
  "/admin/vouchers": "Admin",
  "/admin/vouchers/new": "Admin",
  "/admin/reviews": "Admin",
  "/admin/messages": "Admin",
});

// Protected pages with one record id. The exact form keeps the return path local.
const DETAIL_PATH =
  /^(\/orders|\/admin\/orders|\/admin\/vouchers|\/admin\/products|\/admin\/messages)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function detailPath(base, id) {
  const path = `${base}/${id}`;
  return DETAIL_PATH.test(path) ? path : null;
}

function routeRole(path) {
  if (typeof path !== "string") return null;
  const base = DETAIL_PATH.exec(path)?.[1] ?? path;
  return Object.hasOwn(ROUTE_ROLES, base) ? ROUTE_ROLES[base] : null;
}

export function safeReturnTo(value) {
  return routeRole(value) ? value : null;
}

// A product page is public, but a guest who wants to buy comes back to it after signing in.
// Encoded slashes, backslashes and dots are refused, so the address always stays a product page.
const PRODUCT_PATH = /^\/products\/(?:[a-z0-9-]|%(?!2F|5C|2E)[0-9A-F]{2})+$/i;

export function loginReturnTo(value) {
  return typeof value === "string" && PRODUCT_PATH.test(value) ? value : safeReturnTo(value);
}

// Session must come from the server verifier, never from browser state or decoded JWT alone.
export function routeRedirect(path, session) {
  if (!safeReturnTo(path)) throw new TypeError("Unknown protected route");
  if (!session) return `/login?next=${encodeURIComponent(path)}`;
  return session.role === routeRole(path) ? null : "/forbidden";
}
