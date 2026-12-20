"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";

// A button that asks first, then reports the result. onDone moves the focus, because the button
// often disappears together with the state that allowed the action.
export default function ConfirmAction({
  label,
  ariaLabel,
  variant = "primary",
  size,
  disabled,
  title,
  description,
  confirmLabel,
  cancelLabel,
  successMessage,
  onConfirm,
  onDone,
}) {
  const [open, setOpen] = useState(false);
  // Set in the click itself: the mutation state arrives a moment later, after a fast second click.
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    setBusy(true);
    try {
      await onConfirm();
      notify("success", successMessage);
    } catch (error) {
      notify("error", getSafeErrorMessage(error));
    }
    setBusy(false);
    setOpen(false);
    onDone?.();
  }

  return (
    <>
      <Button
        variant={variant === "danger" ? "danger-quiet" : variant}
        size={size}
        aria-label={ariaLabel}
        disabled={disabled || busy}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        onConfirm={() => void handleConfirm()}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        destructive={variant === "danger"}
        busy={busy}
      />
    </>
  );
}
