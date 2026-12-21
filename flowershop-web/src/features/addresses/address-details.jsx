import Badge from "@/components/ui/badge";
import { HOME_COUNTRY } from "@/features/addresses/address.schema";

export default function AddressDetails({ address }) {
  const { addressLine, ward, district, province, postalCode, countryCode } = address;
  return (
    <div className="min-w-0 text-sm wrap-break-word text-muted">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-foreground">{address.recipientName}</span>
        <span>{address.recipientPhone}</span>
        {address.isDefault && <Badge variant="success">Mặc định</Badge>}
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
