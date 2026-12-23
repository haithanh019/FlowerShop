"use client";

import { useEffect, useRef, useState } from "react";
import FadeImage from "@/components/common/fade-image";
import ProductArtwork from "@/features/products/product-artwork";
import { useProductPhoto } from "@/features/products/use-products";

const WIDTH = 480;
const HEIGHT = 600;
const CARD_SIZES = "(min-width: 64rem) 20rem, (min-width: 48rem) 33vw, 50vw";

// List DTOs have no image, so each card asks for its own once it is about to be seen.
// sizes: how wide it is shown. The default fits a card in the product grid.
export default function ProductPhoto({ productId, sizes = CARD_SIZES }) {
  const container = useRef(null);
  const [visible, setVisible] = useState(false);
  const [broken, setBroken] = useState(false);
  const { data: url } = useProductPhoto(productId, visible);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} className="overflow-hidden rounded-control bg-blush">
      {url && !broken ? (
        // Decorative: the card already names the product.
        <FadeImage
          src={url}
          alt=""
          width={WIDTH}
          height={HEIGHT}
          sizes={sizes}
          // The observer above already waited until the card is near.
          loading="eager"
          onError={() => setBroken(true)}
          className="aspect-4/5 w-full object-cover motion-safe:group-hover:scale-105"
        />
      ) : (
        <ProductArtwork />
      )}
    </div>
  );
}
