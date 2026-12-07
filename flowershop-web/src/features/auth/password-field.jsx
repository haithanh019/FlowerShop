"use client";

import { useState } from "react";
import FormField from "@/components/forms/form-field";
import Input from "@/components/ui/input";
import Button from "@/components/ui/button";

export default function PasswordField({
  label,
  registration,
  error,
  description,
  autoComplete = "new-password",
}) {
  const [visible, setVisible] = useState(false);
  return (
    <FormField label={label} required error={error} description={description}>
      {(field) => (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Input
            {...registration}
            {...field}
            type={visible ? "text" : "password"}
            autoComplete={autoComplete}
            className="min-w-0 flex-1 basis-36"
          />
          <Button
            variant="secondary"
            size="sm"
            aria-label={`${visible ? "Ẩn" : "Hiện"} ${label.toLowerCase()}`}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? "Ẩn" : "Hiện"}
          </Button>
        </div>
      )}
    </FormField>
  );
}
