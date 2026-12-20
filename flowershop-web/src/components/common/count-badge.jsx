export default function CountBadge({ count, unit }) {
  if (!count) return null;
  return (
    <span className="min-w-5 rounded-full bg-accent px-1.5 py-0.5 text-center text-xs font-semibold text-on-accent">
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">
        , {count} {unit}
      </span>
    </span>
  );
}
