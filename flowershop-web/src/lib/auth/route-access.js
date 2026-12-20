// Exact, local destinations only. Extend explicitly when new protected pages are added.
export const ROUTE_ROLES = Object.freeze({
  "/account": "Customer",
  "/cart": "Customer",
  "/checkout": "Customer",
  "/orders": "Customer",
  "/reviews": "Customer",
  "/notifications": "Customer",
  "/admin": "Admin",
  "/admin/categories": "Admin",
  "/admin/products": "Admin",
  "/admin/orders": "Admin",
  "/admin/vouchers": "Admin",
  "/admin/reviews": "Admin",
});

// The only protected pages with a parameter. The exact form keeps the return path local.
const ORDER_PATH = /^\/orders\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function orderPath(orderId) {
  const path = `/orders/${orderId}`;
  return ORDER_PATH.test(path) ? path : null;
}

function routeRole(path) {
  if (typeof path !== "string") return null;
  if (Object.hasOwn(ROUTE_ROLES, path)) return ROUTE_ROLES[path];
  return ORDER_PATH.test(path) ? ROUTE_ROLES["/orders"] : null;
}

export function safeReturnTo(value) {
  return routeRole(value) ? value : null;
}

// Session must come from the server verifier, never from browser state or decoded JWT alone.
export function routeRedirect(path, session) {
  if (!safeReturnTo(path)) throw new TypeError("Unknown protected route");
  if (!session) return `/login?next=${encodeURIComponent(path)}`;
  return session.role === routeRole(path) ? null : "/forbidden";
}
