export default function StarRating({ rating }) {
  return (
    <p className="text-sm text-primary">
      <span aria-hidden="true">{"★".repeat(rating) + "☆".repeat(5 - rating)}</span>
      <span className="sr-only">{rating}/5 sao</span>
    </p>
  );
}
