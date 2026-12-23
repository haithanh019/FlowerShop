"use client";

import { useState } from "react";
import FadeImage from "@/components/common/fade-image";
import ProductArtwork from "@/features/products/product-artwork";

// Decorative: the product name is next to it.
export default function ProductThumbnail({ url }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) return <ProductArtwork />;
  return (
    <span className="block overflow-hidden rounded-control bg-blush">
      <FadeImage
        src={url}
        alt=""
        width={192}
        height={240}
        sizes="6rem"
        onError={() => setBroken(true)}
        className="aspect-4/5 w-full object-cover"
      />
    </span>
  );
}
