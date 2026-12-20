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
        <div className="relative min-w-0">
          <Input
            {...registration}
            {...field}
            type={visible ? "text" : "password"}
            autoComplete={autoComplete}
            className="pr-20!"
          />
          <Button
            variant="ghost"
            size="sm"
            className="absolute inset-y-0.5 right-0.5"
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
