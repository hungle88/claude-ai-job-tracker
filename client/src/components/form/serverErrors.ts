import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "../../api/http";

/**
 * Shows a server's per-field messages (from a 400 or 409) on the matching form fields.
 * Returns true if at least one was shown, so the caller can skip a duplicate form-level alert.
 */
export function applyServerFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): boolean {
  if (!(error instanceof ApiError)) return false;
  const messages = error.fieldErrors();
  let applied = false;
  for (const field of fields) {
    const message = messages[field];
    if (message !== undefined) {
      setError(field, { type: "server", message }, { shouldFocus: !applied });
      applied = true;
    }
  }
  return applied;
}
