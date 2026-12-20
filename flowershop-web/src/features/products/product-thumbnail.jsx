"use client";

import { useState } from "react";
import Image from "next/image";
import ProductArtwork from "@/features/products/product-artwork";

// Decorative: the product name is next to it. See ProductGallery about unoptimized.
export default function ProductThumbnail({ url }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) return <ProductArtwork />;
  return (
    <Image
      src={url}
      alt=""
      width={192}
      height={240}
      unoptimized
      onError={() => setBroken(true)}
      className="aspect-4/5 w-full rounded-control bg-blush object-cover"
    />
  );
}
