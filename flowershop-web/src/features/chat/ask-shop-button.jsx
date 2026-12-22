"use client";

import Icon from "@/components/ui/icon";
import { askShop } from "@/features/chat/chat-panel-state";
import { useAuth } from "@/providers/auth-provider";
import { cn } from "@/utils/cn";

// One line that opens the chat with the subject already written; the customer adds the question and
// sends it.
export default function AskShopButton({ text, className, children }) {
  const { session } = useAuth();
  if (session?.role === "Admin") return null;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => askShop(session?.accountId, text)}
      className={cn(
        "flex min-h-12 w-full items-center gap-3 text-left text-sm font-medium text-foreground hover:text-primary sm:text-base",
        className,
      )}
    >
      <Icon name="chat" className="size-5 text-primary" />
      {children}
      <Icon name="chevron" className="ml-auto size-4 text-muted" />
    </button>
  );
}
