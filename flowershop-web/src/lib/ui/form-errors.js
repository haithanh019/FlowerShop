import { ApiError } from "@/lib/api/api-error";
import { getErrorMessage } from "@/lib/api/error-codes";

export function getSafeErrorMessage(error) {
  return error instanceof ApiError
    ? getErrorMessage(error.code, error.status)
    : getErrorMessage("UNKNOWN_ERROR");
}

// Marks the rejected fields and shows one safe message for the whole form.
export function setFormErrors(setError, error, fields) {
  if (error instanceof ApiError) {
    for (const field of fields) {
      if (Object.hasOwn(error.fieldErrors, field)) {
        setError(field, { type: "server", message: error.fieldErrors[field] });
      }
    }
  }
  setError("root.server", { type: "server", message: getSafeErrorMessage(error) });
}
