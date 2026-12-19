"use client";

import { useRef, useState } from "react";
import EmptyState from "@/components/common/empty-state";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import AddressForm from "@/features/addresses/address-form";
import {
  useAddresses,
  useRemoveAddress,
  useSetDefaultAddress,
} from "@/features/addresses/use-addresses";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";

function AddressDetails({ address }) {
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

export default function AddressBook({ accountId }) {
  const query = useAddresses(accountId);
  const remove = useRemoveAddress(accountId);
  const setDefault = useSetDefaultAddress(accountId);
  const titleRef = useRef(null);
  // "new", the id of the address being edited, or null.
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  const [busy, setBusy] = useState(false);
  const locked = busy || editing !== null;

  // The control that had the focus is gone once a form closes or an address is removed.
  function closeForm() {
    setEditing(null);
    titleRef.current?.focus();
  }

  function handleSaved() {
    closeForm();
    notify("success", "Đã lưu địa chỉ.");
  }

  async function handleSetDefault(address) {
    setBusy(true);
    try {
      await setDefault.mutateAsync(address.id);
      notify("success", "Đã đổi địa chỉ mặc định.");
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
  }

  async function handleRemove() {
    setBusy(true);
    try {
      await remove.mutateAsync(removing.id);
      notify("success", "Đã xóa địa chỉ.");
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
    setRemoving(null);
    titleRef.current?.focus();
  }

  function renderAddress(address) {
    if (editing === address.id) {
      return (
        <AddressForm
          accountId={accountId}
          address={address}
          onSaved={handleSaved}
          onCancel={closeForm}
        />
      );
    }
    return (
      <>
        <AddressDetails address={address} />
        <div
          role="group"
          aria-label={`Thao tác với địa chỉ của ${address.recipientName}, ${address.addressLine}`}
          className="mt-3 flex flex-wrap gap-2"
        >
          <Button
            size="sm"
            variant="secondary"
            disabled={locked}
            onClick={() => setEditing(address.id)}
          >
            Sửa
          </Button>
          {!address.isDefault && (
            <Button
              size="sm"
              variant="secondary"
              disabled={locked}
              onClick={() => handleSetDefault(address)}
            >
              Đặt làm mặc định
            </Button>
          )}
          <Button size="sm" variant="ghost" disabled={locked} onClick={() => setRemoving(address)}>
            Xóa
          </Button>
        </div>
      </>
    );
  }

  function renderList() {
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
    if (!query.data.length) {
      return editing === "new" ? null : (
        <EmptyState
          title="Chưa có địa chỉ"
          description="Thêm địa chỉ nhận hoa để đặt hàng nhanh hơn."
        />
      );
    }
    return (
      <ul className="grid gap-4">
        {query.data.map((address) => (
          <li key={address.id} className="rounded-control border border-border p-4">
            {renderAddress(address)}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2
          id="addresses-title"
          ref={titleRef}
          tabIndex={-1}
          className="text-lg font-semibold text-foreground"
        >
          Địa chỉ nhận hoa
        </h2>
        {query.data && (
          <Button size="sm" disabled={locked} onClick={() => setEditing("new")}>
            Thêm địa chỉ
          </Button>
        )}
      </div>
      {editing === "new" && (
        <div className="mb-5 rounded-control border border-border p-4">
          <AddressForm accountId={accountId} onSaved={handleSaved} onCancel={closeForm} />
        </div>
      )}
      {renderList()}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        onConfirm={handleRemove}
        title="Xóa địa chỉ?"
        description={
          removing &&
          `Địa chỉ của ${removing.recipientName} tại ${removing.addressLine} sẽ bị xóa khỏi tài khoản.`
        }
        confirmLabel="Xóa địa chỉ"
        destructive
        busy={busy}
      />
    </>
  );
}
