import Badge from "@/components/ui/badge";
import { ORDER_STATUS_LABELS } from "@/features/orders/order-labels";

export default function OrderStatusBadge({ status }) {
  const { label, variant } = ORDER_STATUS_LABELS[status];
  return <Badge variant={variant}>{label}</Badge>;
}
