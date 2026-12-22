"use client";

import { useSyncExternalStore } from "react";

// The pages of the shop with the same conversations.
export const CHAT_PAGE_PATH = "/admin/messages";

// One chat panel for the whole site, so a popup or a link on any page can open it. It stays open
// while the visitor moves on. For the shop, customerId is the open conversation; null is the list.
// asked counts the questions started from a page, so an open form shows the new text.
const CLOSED = Object.freeze({ open: false, customerId: null, asked: 0 });
const RESUME_KEY = "flowershop:chat-resume";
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

// Unsent text of each conversation. It survives closing the panel, but not a reload.
const drafts = new Map();
const draftKey = (accountId, customerId) => `${accountId ?? "guest"}:${customerId ?? ""}`;

export const readDraft = (accountId, customerId) =>
  drafts.get(draftKey(accountId, customerId)) ?? "";
export const saveDraft = (accountId, customerId, text) =>
  drafts.set(draftKey(accountId, customerId), text);

// Text the customer has already written stays in front of the new subject.
export function askShop(accountId, text) {
  const draft = readDraft(accountId);
  if (!draft.includes(text)) saveDraft(accountId, undefined, draft ? `${draft}\n${text}` : text);
  change({ open: true, customerId: null, asked: state.asked + 1 });
}

// Signing in loads the site again. The chat then opens by itself with what the guest wanted to ask.
export function keepChatForSignIn() {
  try {
    window.sessionStorage.setItem(RESUME_KEY, readDraft());
  } catch {
    // Without storage the customer opens the chat again.
  }
  closeChat();
}

export function resumeChat(accountId) {
  try {
    const draft = window.sessionStorage.getItem(RESUME_KEY);
    if (draft === null) return;
    window.sessionStorage.removeItem(RESUME_KEY);
    saveDraft(accountId, undefined, draft);
    openChat();
  } catch {
    // See keepChatForSignIn.
  }
}
