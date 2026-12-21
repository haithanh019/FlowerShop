"use client";

import { toast } from "sonner";

// globals.css gives each type its colors.
const types = Object.freeze(["success", "warning", "error", "info"]);

// Pass localized, safe messages only; never pass an upstream exception or response body.
// A second notice with the same id replaces the first one.
export function notify(type, message, options) {
  if (!types.includes(type) || typeof message !== "string" || !message.trim()) {
    throw new TypeError("Unsupported toast type or empty message");
  }
  return toast[type](message, options);
}

export function closeNotice(id) {
  toast.dismiss(id);
}
