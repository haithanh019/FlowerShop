"use client";

import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { askShop } from "@/features/chat/chat-panel-state";
import { useAuth } from "@/providers/auth-provider";

// Opens the chat with the subject already written; the customer adds the question and sends it.
export default function AskShopButton({ text, className, children }) {
  const { session } = useAuth();
  if (session?.role === "Admin") return null;
  return (
    <Button
      variant="secondary"
      aria-haspopup="dialog"
      className={className}
      onClick={() => askShop(session?.accountId, text)}
    >
      <Icon name="chat" />
      {children}
    </Button>
  );
}
