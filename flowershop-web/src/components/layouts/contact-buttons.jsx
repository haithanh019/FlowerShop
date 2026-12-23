import { SITE } from "@/constants/site";
import { cn } from "@/utils/cn";

const LINKS = [
  {
    href: SITE.zaloUrl,
    label: "Nhắn Zalo cho tiệm",
    className: "bg-[#0068ff]",
    icon: <span className="text-sm font-bold md:text-base">Zalo</span>,
  },
  {
    href: SITE.facebookUrl,
    label: "Facebook của tiệm",
    className: "bg-linear-to-tr from-[#0a7cff] via-[#a033ff] to-[#ff5c87]",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 fill-current md:size-8">
        <path
          fillRule="evenodd"
          d="M12 2C6.4 2 2 6.1 2 11.5c0 2.9 1.2 5.3 3.2 7V22l3.2-1.7c1.1.4 2.3.6 3.6.6 5.6 0 10-4 10-9.4S17.6 2 12 2ZM6.2 14.4l4.4-5.6 3 2.6 4.2-2.6-4.4 5.6-3-2.6-4.2 2.6Z"
        />
      </svg>
    ),
  },
];

// The owner wants the Messenger symbol to open the Facebook page, not a chat.
// Above the chat button and as large; the open chat takes this place. On phones they stand above
// the bars at the bottom, so they never cover the price or the button in a buy bar.
export default function ContactButtons() {
  return (
    <div className="fixed right-4 bottom-[calc(var(--storefront-nav-clearance)+var(--buy-bar-clearance)+0.75rem)] z-10 grid animate-appear gap-2 md:bottom-20 2xl:right-3 2xl:bottom-24 in-[:root:has([data-chat-panel])]:invisible">
      {LINKS.map(({ href, label, className, icon }) => (
        <a
          key={href}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={`${label} (mở trang mới)`}
          className={cn(
            "grid size-12 place-items-center rounded-full text-white shadow-panel ring-2 ring-white hover:brightness-90 md:size-14",
            className,
          )}
        >
          {icon}
        </a>
      ))}
    </div>
  );
}
