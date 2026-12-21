// Sits on the corner of the icon; the link around it is the positioned parent.
export default function CountBadge({ count, unit }) {
  if (!count) return null;
  return (
    <span className="absolute top-0 right-0 min-w-5 rounded-full bg-white px-1 text-center text-xs leading-5 font-semibold text-primary ring-1 ring-primary">
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">
        , {count} {unit}
      </span>
    </span>
  );
}
