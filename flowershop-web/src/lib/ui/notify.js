"use client";

import { toast } from "sonner";

const colors = Object.freeze({
  success: ["success-soft", "success"],
  warning: ["warning-soft", "warning"],
  error: ["danger-soft", "danger"],
  info: ["info-soft", "info"],
});

// Pass localized, safe messages only; never pass an upstream exception or response body.
// A second notice with the same id replaces the first one.
export function notify(type, message, { description, ...options } = {}) {
  if (!Object.hasOwn(colors, type) || typeof message !== "string" || !message.trim()) {
    throw new TypeError("Unsupported toast type or empty message");
  }
  const [background, foreground] = colors[type];
  return toast[type](message, {
    ...options,
    description,
    style: {
      background: `var(--color-${background})`,
      color: `var(--color-${foreground})`,
      borderColor: `var(--color-${foreground})`,
    },
  });
}

export function closeNotice(id) {
  toast.dismiss(id);
}
