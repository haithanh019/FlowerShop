import { DISPLAY } from "@/constants/display";

// Schema.org Product. Only facts returned by the Backend; "<" is escaped because it lands in a <script>.
export function productJsonLd(product) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    ...(product.description?.trim() && { description: product.description.trim() }),
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: DISPLAY.currency,
      availability: `https://schema.org/${product.isInStock ? "InStock" : "OutOfStock"}`,
    },
    ...(product.reviewCount > 0 && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: product.averageRating,
        reviewCount: product.reviewCount,
      },
    }),
  }).replaceAll("<", "\\u003c");
}
