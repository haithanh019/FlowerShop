"use client";

import { useState } from "react";
import Image from "next/image";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import Skeleton from "@/components/ui/skeleton";
import ProductArtwork from "@/features/products/product-artwork";
import ProductLightbox from "@/features/products/product-lightbox";
import { useProductImages } from "@/features/products/use-products";
import { cn } from "@/utils/cn";

const MAIN_WIDTH = 800;
const MAIN_HEIGHT = 1000;
const THUMBNAIL_SIZE = 80;

export default function ProductGallery({ productId, productName }) {
  const query = useProductImages(productId);
  const [selectedId, setSelectedId] = useState(null);
  const [zoomed, setZoomed] = useState(false);
  const [brokenIds, setBrokenIds] = useState([]);

  if (query.isPending) {
    return (
      <div role="status">
        <span className="sr-only">Đang tải ảnh sản phẩm...</span>
        <Skeleton className="aspect-4/5 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <>
        <ProductArtwork />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-sm text-muted">
            Không tải được ảnh sản phẩm.
          </p>
          <Button
            variant="secondary"
            size="sm"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Tải lại ảnh
          </Button>
        </div>
      </>
    );
  }

  const images = query.data;
  if (images.length === 0) return <ProductArtwork />;

  const current =
    images.find(({ id }) => id === selectedId) ??
    images.find(({ isPrimary }) => isPrimary) ??
    images[0];
  const whole = images.filter(({ id }) => !brokenIds.includes(id));
  const position = `${images.indexOf(current) + 1}/${images.length}`;

  return (
    <>
      {brokenIds.includes(current.id) ? (
        <ProductArtwork />
      ) : (
        <div className="relative">
          {/* unoptimized: the image host already serves the file; never proxy remote URLs through Next.js. */}
          <Image
            key={current.id}
            src={current.url}
            alt={images.length > 1 ? `${productName} – ảnh ${position}` : productName}
            width={MAIN_WIDTH}
            height={MAIN_HEIGHT}
            unoptimized
            loading="eager"
            onError={() => setBrokenIds((ids) => [...ids, current.id])}
            className="aspect-4/5 w-full rounded-control bg-blush object-cover"
          />
          <button
            type="button"
            aria-label="Phóng to ảnh"
            onClick={() => setZoomed(true)}
            className="absolute inset-0 flex cursor-zoom-in items-end justify-end rounded-control p-3"
          >
            <span className="grid size-10 place-items-center rounded-full bg-surface/90 text-primary">
              <Icon name="expand" />
            </span>
          </button>
        </div>
      )}
      {images.length > 1 && (
        <ul aria-label="Ảnh sản phẩm" className="mt-3 flex flex-wrap gap-2">
          {images.map((image, index) => (
            <li key={image.id}>
              <button
                type="button"
                aria-label={`Xem ảnh ${index + 1}`}
                aria-pressed={image.id === current.id}
                onClick={() => setSelectedId(image.id)}
                className={cn(
                  "block size-16 overflow-hidden rounded-control border-2 bg-background sm:size-20",
                  image.id === current.id
                    ? "border-primary"
                    : "border-border hover:border-primary/50",
                )}
              >
                <Image
                  src={image.url}
                  alt=""
                  width={THUMBNAIL_SIZE}
                  height={THUMBNAIL_SIZE}
                  unoptimized
                  className="size-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      {zoomed && (
        <ProductLightbox
          images={whole}
          start={whole.indexOf(current)}
          productName={productName}
          onClose={({ id }) => {
            setSelectedId(id);
            setZoomed(false);
          }}
        />
      )}
    </>
  );
}
