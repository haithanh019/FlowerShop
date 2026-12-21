"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { chatKey } from "@/features/chat/chat-service";

const RETRY_MS = 10_000;

// Reads the chat again when the Backend signals a change. Every connection starts with a signal,
// so messages written while it was closed are found as well. A hidden page closes its connection:
// it cannot show a popup, and browsers allow only a few connections to one website over HTTP/1.1.
export function useChatEvents(accountId) {
  const client = useQueryClient();
  useEffect(() => {
    let source;
    let retry;
    function close() {
      clearTimeout(retry);
      source?.close();
    }
    function connect() {
      close();
      if (document.visibilityState === "hidden") return;
      const opened = new EventSource("/api/chat-events");
      source = opened;
      opened.onmessage = ({ data }) => {
        if (data === "changed") void client.invalidateQueries({ queryKey: chatKey(accountId) });
      };
      // The browser reconnects by itself, except after an error answer.
      opened.onerror = () => {
        if (opened.readyState === EventSource.CLOSED) retry = setTimeout(connect, RETRY_MS);
      };
    }
    connect();
    document.addEventListener("visibilitychange", connect);
    return () => {
      document.removeEventListener("visibilitychange", connect);
      close();
    };
  }, [accountId, client]);
}
