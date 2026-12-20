"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

// The code stays after # in the address, so it is never sent to a server by opening the page.
// Null until the browser has read the address.
export function useLinkCode() {
  return useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => null,
  );
}
