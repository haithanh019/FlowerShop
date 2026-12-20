// The message set by setFormErrors.
export default function FormError({ error }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm text-danger">
      {error.message}
    </p>
  );
}
