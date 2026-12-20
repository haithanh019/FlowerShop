"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { isQuantity } from "@/features/cart/cart-service";

// Typing is committed on Enter or blur, so one edit never becomes several requests.
// An invalid entry returns to the last accepted quantity.
export default function QuantityField({ label, value, onChange, disabled = false }) {
  const [draft, setDraft] = useState(null);

  function change(quantity) {
    setDraft(null);
    if (isQuantity(quantity) && quantity !== value) onChange(quantity);
  }
  function commitDraft() {
    if (draft !== null) change(/^\d+$/.test(draft) ? Number(draft) : NaN);
  }

  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center rounded-full border border-control-border bg-surface"
    >
      <Button
        variant="ghost"
        aria-label="Giảm số lượng"
        className="min-w-11 px-0!"
        disabled={disabled || value <= 1}
        onClick={() => change(value - 1)}
      >
        −
      </Button>
      <Input
        aria-label="Số lượng"
        inputMode="numeric"
        autoComplete="off"
        maxLength={10}
        disabled={disabled}
        value={draft ?? String(value)}
        onChange={(event) => setDraft(event.target.value.trim())}
        onBlur={commitDraft}
        onKeyDown={(event) => {
          if (event.key === "Enter") commitDraft();
        }}
        className="max-w-12 border-0! bg-transparent! px-0! text-center"
      />
      <Button
        variant="ghost"
        aria-label="Tăng số lượng"
        className="min-w-11 px-0!"
        disabled={disabled}
        onClick={() => change(value + 1)}
      >
        +
      </Button>
    </div>
  );
}
