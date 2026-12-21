"use client";

import { openChat } from "@/features/chat/chat-panel-state";

// For server components, which cannot pass a click handler themselves.
export default function OpenChatButton({ className, children }) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={() => openChat()} className={className}>
      {children}
    </button>
  );
}
