import Badge from "@/components/ui/badge";
import { DISPLAY } from "@/constants/display";

export function ProductRating({ product, className }) {
  return (
    <p className={className}>
      {product.averageRating === null ? (
        "Chưa có đánh giá"
      ) : (
        <>
          <span aria-hidden="true" className="text-star">
            ★{" "}
          </span>
          {product.averageRating.toLocaleString(DISPLAY.locale)}/5 ({product.reviewCount} đánh giá)
        </>
      )}
    </p>
  );
}

export function ProductStock({ product, className }) {
  return (
    <Badge variant={product.isInStock ? "success" : "neutral"} className={className}>
      {product.isInStock ? "Còn hàng" : "Hết hàng"}
    </Badge>
  );
}
