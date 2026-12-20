export default function AddressDetails({ address }) {
  const { addressLine, ward, district, province, postalCode, countryCode } = address;
  return (
    <div className="min-w-0 text-sm wrap-break-word text-muted">
      <p className="font-semibold text-foreground">
        {address.recipientName}
        {address.isDefault && (
          <span className="ml-2 inline-block rounded-control bg-success-soft px-2 py-0.5 text-xs text-success">
            Mặc định
          </span>
        )}
      </p>
      <p className="mt-1">{address.recipientPhone}</p>
      <p>
        {[addressLine, ward, district, province, postalCode, countryCode]
          .filter(Boolean)
          .join(", ")}
      </p>
    </div>
  );
}
