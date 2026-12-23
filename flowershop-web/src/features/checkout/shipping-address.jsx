"use client";

import { useState } from "react";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import RowsSkeleton from "@/components/common/rows-skeleton";
import Button from "@/components/ui/button";
import { CHOICE_CLASSES } from "@/components/ui/control-styles";
import AddressDetails from "@/features/addresses/address-details";
import AddressForm from "@/features/addresses/address-form";
import { isDeliverable } from "@/features/addresses/address.schema";

export default function ShippingAddress({ accountId, query, selectedId, onSelect, disabled }) {
  const [adding, setAdding] = useState(false);

  if (query.isPending) {
    return (
      <LoadingState label="Đang tải địa chỉ...">
        <RowsSkeleton rows={2} />
      </LoadingState>
    );
  }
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
          <legend className="sr-only">Chọn địa chỉ nhận hàng</legend>
          {query.data.map((address) => (
            <label key={address.id} className={CHOICE_CLASSES}>
              <input
                type="radio"
                name="shippingAddressId"
                value={address.id}
                checked={address.id === selectedId}
                disabled={!isDeliverable(address)}
                onChange={() => onSelect(address.id)}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <AddressDetails address={address} showArea />
            </label>
          ))}
        </fieldset>
      ) : (
        !adding && <p className="text-sm text-muted">Bạn chưa có địa chỉ nhận hàng.</p>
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
