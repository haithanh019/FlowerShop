// Exact, local destinations only. Extend explicitly when new protected pages are added.
export const ROUTE_ROLES = Object.freeze({
  "/account": "Customer",
  "/cart": "Customer",
  "/checkout": "Customer",
  "/admin": "Admin",
  "/admin/categories": "Admin",
  "/admin/products": "Admin",
  "/admin/orders": "Admin",
  "/admin/vouchers": "Admin",
  "/admin/reviews": "Admin",
});

export function safeReturnTo(value) {
  return typeof value === "string" && Object.hasOwn(ROUTE_ROLES, value) ? value : null;
}

// Session must come from the server verifier, never from browser state or decoded JWT alone.
export function routeRedirect(path, session) {
  if (!safeReturnTo(path)) throw new TypeError("Unknown protected route");
  if (!session) return `/login?next=${encodeURIComponent(path)}`;
  return session.role === ROUTE_ROLES[path] ? null : "/forbidden";
}
