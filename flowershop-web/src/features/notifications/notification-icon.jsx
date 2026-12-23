import Icon from "@/components/ui/icon";
import { NOTIFICATION_TYPE } from "@/constants/enums";
import { cn } from "@/utils/cn";

const ICONS = {
  [NOTIFICATION_TYPE.Order]: "box",
  [NOTIFICATION_TYPE.Payment]: "card",
  [NOTIFICATION_TYPE.Promotion]: "tag",
};

export default function NotificationIcon({ item }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full",
        item.isRead ? "bg-subtle text-muted" : "bg-blush text-primary",
      )}
    >
      <Icon name={ICONS[item.type] ?? "bell"} />
    </span>
  );
}
