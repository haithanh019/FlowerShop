"use client";

import { useSyncExternalStore } from "react";
import CartLink from "@/components/layouts/cart-link";
import Icon from "@/components/ui/icon";
import { useAuth } from "@/providers/auth-provider";
import { cn } from "@/utils/cn";

const ITEM_CLASSES =
  "relative grid w-full justify-items-center gap-1 rounded-md py-2 text-center text-xs leading-tight font-medium hover:bg-white/15 focus-visible:-outline-offset-2";

function subscribe(onScroll) {
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}
const isScrolled = () => window.scrollY > window.innerHeight / 2;

function scrollToTop() {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // The button disappears at the top, so the focus must not stay on it.
  document.getElementById("main-content")?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
}

// In the empty space at the right of the content, so it never covers a product or a button.
// Narrower screens have no such space; there the header has the cart. The buttons for Zalo,
// Facebook and the chat are below, and the open chat takes this place.
export default function QuickLinks() {
  const scrolled = useSyncExternalStore(subscribe, isScrolled, () => false);
  const isShop = useAuth().session?.role === "Admin";
  if (isShop && !scrolled) return null;
  return (
    <nav
      aria-label="Truy cập nhanh"
      className="fixed right-2 bottom-56 z-10 w-16 rounded-control bg-primary p-1 text-white shadow-panel [--color-focus:var(--color-white)] max-2xl:hidden in-[:root:has([data-chat-panel])]:invisible"
    >
      {scrolled && (
        <button type="button" onClick={scrollToTop} className={cn(ITEM_CLASSES, "animate-appear")}>
          <Icon name="chevron" className="size-5 -rotate-90" />
          Lên đầu trang
        </button>
      )}
      {!isShop && <CartLink className={ITEM_CLASSES}>Giỏ hàng</CartLink>}
    </nav>
  );
}
