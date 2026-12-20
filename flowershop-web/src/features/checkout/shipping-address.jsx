"use client";

import { useState } from "react";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import AddressDetails from "@/features/addresses/address-details";
import AddressForm from "@/features/addresses/address-form";

export default function ShippingAddress({ accountId, query, selectedId, onSelect, disabled }) {
  const [adding, setAdding] = useState(false);

  if (query.isPending) return <LoadingState label="Đang tải địa chỉ..." />;
  if (!query.data) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  return (
    <div className="grid gap-4">
      {query.data.length > 0 ? (
        <fieldset disabled={disabled} className="grid min-w-0 gap-3">
          <legend className="sr-only">Chọn địa chỉ nhận hoa</legend>
          {query.data.map((address) => (
            <label
              key={address.id}
              className="flex cursor-pointer gap-3 rounded-control border border-border p-4 has-checked:border-primary has-checked:bg-background"
            >
              <input
                type="radio"
                name="shippingAddressId"
                value={address.id}
                checked={address.id === selectedId}
                onChange={() => onSelect(address.id)}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <AddressDetails address={address} />
            </label>
          ))}
        </fieldset>
      ) : (
        !adding && <p className="text-sm text-muted">Bạn chưa có địa chỉ nhận hoa.</p>
      )}
      {adding ? (
        <div className="rounded-control border border-border p-4">
          <AddressForm
            accountId={accountId}
            onSaved={(address) => {
              setAdding(false);
              onSelect(address.id);
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          disabled={disabled}
          onClick={() => setAdding(true)}
          className="justify-self-start"
        >
          Thêm địa chỉ mới
        </Button>
      )}
    </div>
  );
}
