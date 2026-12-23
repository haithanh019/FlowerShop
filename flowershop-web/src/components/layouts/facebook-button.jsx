import Icon from "@/components/ui/icon";
import { SITE } from "@/constants/site";

// Above the chat button; the open chat takes this place. On phones it stands above the bars at the
// bottom, so it never covers a price or the buy button.
export default function FacebookButton() {
  return (
    <a
      href={SITE.facebookUrl}
      target="_blank"
      rel="noreferrer"
      aria-label="Facebook của tiệm (mở trang mới)"
      className="fixed right-4 bottom-[calc(var(--storefront-nav-clearance)+var(--buy-bar-clearance)+0.75rem)] z-10 grid size-12 animate-appear place-items-center rounded-full bg-[#1877f2] text-white shadow-panel ring-2 ring-white hover:brightness-90 md:right-5 md:bottom-20 2xl:right-4 2xl:bottom-24 in-[:root:has([data-chat-panel])]:invisible"
    >
      <Icon name="facebook" className="size-6 fill-current" />
    </a>
  );
}
