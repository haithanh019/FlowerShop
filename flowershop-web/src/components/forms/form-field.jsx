"use client";

import { useId } from "react";
import { cn } from "@/utils/cn";

// The render function explicitly binds the native control's accessibility attributes.
export default function FormField({
  id,
  label,
  required = false,
  description,
  error,
  describedBy,
  className,
  hideLabel = false,
  children,
}) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const descriptionId = `${controlId}-description`;
  const errorId = `${controlId}-error`;
  const controlProps = {
    id: controlId,
    required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby":
      cn(describedBy, description && descriptionId, error && errorId) || undefined,
  };

  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <label
        htmlFor={controlId}
        className={hideLabel ? "sr-only" : "text-sm font-semibold text-foreground"}
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-danger">
            *
          </span>
        )}
      </label>
      {children(controlProps)}
      {description && (
        <p id={descriptionId} className="text-sm text-muted">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="wrap-break-word text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
