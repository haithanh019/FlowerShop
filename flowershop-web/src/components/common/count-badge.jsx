// Sits on the corner of an icon in the middle of the positioned parent. A parent with its label
// beside the icon sets --icon-center.
export default function CountBadge({ count, unit }) {
  if (!count) return null;
  return (
    <span className="absolute top-0.5 left-(--icon-center,50%) ml-0.5 min-w-5 rounded-full bg-cherry px-1 text-center text-xs leading-5 font-semibold text-white ring-1 ring-white">
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">
        , {count} {unit}
      </span>
    </span>
  );
}
