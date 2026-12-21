import { isGuid } from "@/lib/odata/odata-dto";

const KEY = "flowershop:recent-products";
// One more than shown, because the open product is left out on its own page.
const MAX = 7;
const listeners = new Set();

// Only ids are kept, and only in this browser: names and prices are always read again.
export function parseRecentProducts(stored) {
  try {
    const ids = JSON.parse(stored);
    return Array.isArray(ids) ? ids.filter(isGuid).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

// The browser may refuse storage; the list is then simply empty.
export function readRecentProducts() {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function change(ids) {
  try {
    if (ids.length) window.localStorage.setItem(KEY, JSON.stringify(ids));
    else window.localStorage.removeItem(KEY);
  } catch {
    return;
  }
  listeners.forEach((listener) => listener());
}

export function addRecentProduct(id) {
  const ids = parseRecentProducts(readRecentProducts());
  if (ids[0] !== id) change([id, ...ids.filter((other) => other !== id)].slice(0, MAX));
}

export function clearRecentProducts() {
  change([]);
}

export function subscribeRecentProducts(listener) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
