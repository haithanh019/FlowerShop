"use client";

import { useSyncExternalStore } from "react";

// One chat panel for the whole site, so a popup or a link on any page can open it. It stays open
// while the visitor moves on. For the shop, customerId is the open conversation; null is the list.
const CLOSED = Object.freeze({ open: false, customerId: null });
const listeners = new Set();
let state = CLOSED;

function change(next) {
  state = Object.freeze({ ...state, ...next });
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getChatPanel = () => state;
export const openChat = (customerId = null) => change({ open: true, customerId });
// The shop comes back to the same conversation.
export const closeChat = () => change({ open: false });

export function useChatPanel() {
  return useSyncExternalStore(subscribe, getChatPanel, () => CLOSED);
}
