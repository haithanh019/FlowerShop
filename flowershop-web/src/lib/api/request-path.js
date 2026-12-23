import { buildEndpointPath, getEndpoint } from "./endpoints";

const PUBLIC_READ_KEYS = new Set([
  "products.list",
  "products.detail",
  "products.images",
  "products.reviews",
  "products.reviewSummary",
  "categories.list",
  "categories.detail",
]);

// Enabled one feature at a time. Everything else stays unreachable from the browser.
const PRIVATE_KEYS = new Set([
  "profile.get",
  "profile.update",
  "profile.resendVerification",
  "addresses.list",
  "addresses.create",
  "addresses.update",
  "addresses.remove",
  "addresses.setDefault",
  "cart.get",
  "cart.addItem",
  "cart.updateItem",
  "cart.removeItem",
  "vouchers.available",
  "orders.quote",
  "orders.checkout",
  "orders.list",
  "orders.detail",
  "orders.cancel",
  "orders.openPayment",
  "orders.refreshPayment",
  "reviews.mine",
  "reviews.eligibleItems",
  "reviews.create",
  "reviews.update",
  "reviews.remove",
  "notifications.list",
  "notifications.unreadCount",
  "notifications.markRead",
  "notifications.markAllRead",
  "chat.messages",
  "chat.send",
  "chat.markRead",
  "chat.unread",
  "adminChat.conversations",
  "adminChat.messages",
  "adminChat.send",
  "adminChat.markRead",
  "adminChat.unread",
  "adminOrders.list",
  "adminOrders.revenue",
  "adminOrders.detail",
  "adminOrders.updateStatus",
  "adminOrders.confirmCod",
  "adminOrders.confirmRefund",
  "adminOrders.cancel",
  "adminVouchers.list",
  "adminVouchers.detail",
  "adminVouchers.create",
  "adminVouchers.update",
  "adminVouchers.updateStatus",
  "adminReviews.list",
  "adminReviews.updateStatus",
  "adminProducts.list",
  "adminProducts.detail",
  "adminProducts.create",
  "adminProducts.update",
  "adminProducts.increaseStock",
  "adminProducts.decreaseStock",
  "adminProducts.images",
  "adminProducts.uploadImage",
  "adminProducts.setPrimaryImage",
  "adminProducts.reorderImages",
  "adminProducts.removeImage",
  "adminCategories.create",
  "adminCategories.update",
  "adminCategories.remove",
]);

export const ACCOUNT_HEADER = "X-FlowerShop-Account";
// The Backend stores an image with an outside service before it answers.
export const UPLOAD_TIMEOUT_MS = 60000;

export function isPrivateEndpoint(key) {
  return PRIVATE_KEYS.has(key) && getEndpoint(key).role !== "Public";
}

export function isPublicReadEndpoint(key) {
  if (!PUBLIC_READ_KEYS.has(key)) return false;
  const { role, method } = getEndpoint(key);
  return role === "Public" && method === "GET";
}

function routeNames(key) {
  return [...getEndpoint(key).path.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
}

export function buildQuery(key, query = {}) {
  const allowed = getEndpoint(key).query;
  if (!query || typeof query !== "object" || Array.isArray(query)) {
    throw new Error("Invalid query parameters");
  }
  const entries = query instanceof URLSearchParams ? query.entries() : Object.entries(query);
  const result = new URLSearchParams();

  for (const [name, value] of entries) {
    if (!allowed.includes(name) || result.has(name)) {
      throw new Error("Unsupported or duplicate query parameter");
    }
    if (
      !["string", "number", "boolean"].includes(typeof value) ||
      (typeof value === "number" && !Number.isFinite(value))
    ) {
      throw new Error("Invalid query value");
    }
    result.set(name, String(value));
  }

  if (result.toString().length > 4096) {
    throw new Error("Query is too long");
  }
  return result.toString();
}

export function buildBackendUrl(origin, key, params = {}, query = {}) {
  const url = new URL(buildEndpointPath(key, params), origin);
  url.search = buildQuery(key, query);
  return url;
}

function buildBffPath(prefix, key, params, query) {
  buildEndpointPath(key, params);
  const segments = [key, ...routeNames(key).map((name) => params[name])];
  const search = buildQuery(key, query);
  return `${prefix}/${segments.join("/")}${search ? `?${search}` : ""}`;
}

export function buildPublicBffPath(key, params = {}, query = {}) {
  if (!isPublicReadEndpoint(key)) {
    throw new Error("Endpoint is not enabled in the public BFF");
  }
  return buildBffPath("/api/bff", key, params, query);
}

export function buildPrivateBffPath(key, params = {}, query = {}) {
  if (!isPrivateEndpoint(key)) {
    throw new Error("Endpoint is not enabled in the private BFF");
  }
  return buildBffPath("/api/private", key, params, query);
}

function parseBffSegments(segments, isEnabled) {
  if (!Array.isArray(segments) || !isEnabled(segments[0])) {
    return null;
  }
  const [key, ...values] = segments;
  const names = routeNames(key);
  if (values.length !== names.length) {
    throw new Error("Invalid route parameters");
  }
  const params = Object.fromEntries(names.map((name, index) => [name, values[index]]));
  buildEndpointPath(key, params);
  return { key, params };
}

export function parsePublicBffSegments(segments) {
  return parseBffSegments(segments, isPublicReadEndpoint);
}

export function parsePrivateBffSegments(segments) {
  return parseBffSegments(segments, isPrivateEndpoint);
}
