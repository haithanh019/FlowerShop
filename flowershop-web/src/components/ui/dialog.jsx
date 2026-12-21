"use client";

import { useEffect, useId, useRef } from "react";

// Controlled native modal. Keep mounted and let the browser manage the top layer and focus.
export default function Dialog({
  open,
  onOpenChange,
  title,
  description,
  dismissible = true,
  role = "dialog",
  children,
}) {
  const ref = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleCancel(event) {
    event.preventDefault();
    if (dismissible) onOpenChange(false);
  }

  return (
    <dialog
      ref={ref}
      role={role}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-panel bg-surface p-6 text-foreground shadow-panel transition-[opacity,translate] duration-(--motion-duration-normal) ease-brand backdrop:bg-deep/60 backdrop:transition-opacity backdrop:duration-(--motion-duration-normal) sm:p-8 starting:open:backdrop:opacity-0 starting:open:translate-y-4 starting:open:opacity-0"
    >
      <h2 id={titleId} className="font-display text-2xl font-semibold text-foreground">
        {title}
      </h2>
      {description && (
        <p id={descriptionId} className="mt-3 text-sm wrap-break-word text-muted">
          {description}
        </p>
      )}
      {children}
    </dialog>
  );
}
