import Badge from "@/components/ui/badge";
import { HOME_COUNTRY, isDeliverable } from "@/features/addresses/address.schema";

// An old order keeps its address without the mark: the delivery area may have been larger then.
export default function AddressDetails({ address, showArea = false }) {
  const { addressLine, ward, district, province, postalCode, countryCode } = address;
  return (
    <div className="min-w-0 text-sm wrap-break-word text-muted">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-foreground">{address.recipientName}</span>
        <span>{address.recipientPhone}</span>
        {address.isDefault && <Badge variant="success">Mặc định</Badge>}
        {showArea && !isDeliverable(address) && (
          <Badge variant="warning">Ngoài khu vực giao hàng</Badge>
        )}
      </p>
      <p className="mt-1">
        {[
          addressLine,
          ward,
          district,
          province,
          postalCode,
          countryCode !== HOME_COUNTRY && countryCode,
        ]
          .filter(Boolean)
          .join(", ")}
      </p>
    </div>
  );
}
