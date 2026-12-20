"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import ProductArtwork from "@/features/products/product-artwork";
import { useProductPhoto } from "@/features/products/use-products";

const SIZE = 480;

// List DTOs have no image, so each card asks for its own once it is about to be seen.
export default function ProductPhoto({ productId }) {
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
    <div ref={container}>
      {url && !broken ? (
        // Decorative: the card already names the product. unoptimized as in the product gallery.
        <Image
          src={url}
          alt=""
          width={SIZE}
          height={SIZE}
          unoptimized
          onError={() => setBroken(true)}
          className="aspect-square w-full rounded-control bg-background object-cover"
        />
      ) : (
        <ProductArtwork />
      )}
    </div>
  );
}
