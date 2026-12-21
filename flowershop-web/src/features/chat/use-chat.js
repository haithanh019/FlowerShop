"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import {
  chatKey,
  getConversationsQueryOptions,
  getMessagesQueryOptions,
  markMessagesRead,
  sendMessage,
} from "@/features/chat/chat-service";

export function useConversations(accountId, filter) {
  const query = useQuery(getConversationsQueryOptions(accountId, filter));
  useSessionRecovery(query.error);
  return query;
}

export function useMessages(accountId, customerId) {
  const query = useInfiniteQuery(getMessagesQueryOptions(accountId, customerId));
  useSessionRecovery(query.error);
  return query;
}

export function useSendMessage(accountId) {
  return usePrivateMutation(accountId, "chat.send", {
    mutationFn: sendMessage,
    refreshKeys: [chatKey(accountId)],
  });
}

export function useMarkMessagesRead(accountId) {
  return usePrivateMutation(accountId, "chat.read", {
    mutationFn: markMessagesRead,
    refreshKeys: [chatKey(accountId)],
  });
}
