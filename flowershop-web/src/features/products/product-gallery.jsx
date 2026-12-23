"use client";

import { useState } from "react";
import FadeImage from "@/components/common/fade-image";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import Skeleton from "@/components/ui/skeleton";
import ProductArtwork from "@/features/products/product-artwork";
import ProductLightbox from "@/features/products/product-lightbox";
import { useProductImages } from "@/features/products/use-products";
import { useSlides } from "@/hooks/use-slides";
import { cn } from "@/utils/cn";

const MAIN_WIDTH = 800;
const MAIN_HEIGHT = 1000;
const THUMBNAIL_SIZE = 88;
// Square and as wide as the screen on a phone, so that the price stays on the first screen.
const PICTURE_CLASSES =
  "aspect-square w-full object-cover md:aspect-4/5 md:max-h-[calc(100dvh-9rem)]";

function Pictures({ images, productName }) {
  const [track, index, show, handleScroll] = useSlides(images.length);
  const [zoomed, setZoomed] = useState(false);
  const [brokenIds, setBrokenIds] = useState([]);
  const whole = images.filter(({ id }) => !brokenIds.includes(id));
  const current = images[index];
  const many = images.length > 1;

  return (
    <div className="gap-4 md:flex md:flex-row-reverse">
      <div className="relative min-w-0 flex-1 overflow-hidden bg-blush max-md:-mx-4 md:self-start md:rounded-panel">
        <ul
          ref={track}
          onScroll={handleScroll}
          // A press on the picture does the same as the button below, which the keyboard reaches.
          onClick={() => setZoomed(whole.includes(current))}
          className="flex cursor-zoom-in snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto scroll-smooth motion-reduce:scroll-auto"
        >
          {images.map((image, position) => (
            <li key={image.id} className="w-full shrink-0 snap-start">
              {brokenIds.includes(image.id) ? (
                <ProductArtwork className={PICTURE_CLASSES} />
              ) : (
                <FadeImage
                  src={image.url}
                  alt={many ? `${productName} – ảnh ${position + 1}/${images.length}` : productName}
                  width={MAIN_WIDTH}
                  height={MAIN_HEIGHT}
                  sizes="(min-width: 48rem) 40rem, 100vw"
                  loading={position ? "lazy" : "eager"}
                  onError={() => setBrokenIds((ids) => [...ids, image.id])}
                  className={PICTURE_CLASSES}
                />
              )}
            </li>
          ))}
        </ul>
        {many && (
          <p
            aria-hidden="true"
            className="absolute right-3 bottom-3 rounded-full bg-foreground/80 px-2.5 py-1 text-xs font-semibold text-white md:hidden"
          >
            {index + 1}/{images.length}
          </p>
        )}
        {whole.includes(current) && (
          <button
            type="button"
            aria-label="Phóng to ảnh"
            onClick={() => setZoomed(true)}
            className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-surface text-primary shadow-panel hover:bg-blush max-md:not-focus-visible:sr-only"
          >
            <Icon name="expand" />
          </button>
        )}
      </div>
      {many && (
        <ul
          aria-label="Ảnh sản phẩm"
          className="flex max-h-[calc(100dvh-9rem)] w-22 shrink-0 flex-col gap-2.5 overflow-y-auto max-md:hidden"
        >
          {images.map((image, position) => (
            <li key={image.id}>
              <button
                type="button"
                aria-label={`Xem ảnh ${position + 1}`}
                aria-pressed={position === index}
                onClick={() => show(position)}
                className={cn(
                  "block w-full overflow-hidden rounded-control border-2 bg-subtle focus-visible:-outline-offset-2",
                  position === index
                    ? "border-primary"
                    : "border-transparent hover:border-primary/50",
                )}
              >
                <FadeImage
                  src={image.url}
                  alt=""
                  width={THUMBNAIL_SIZE}
                  height={THUMBNAIL_SIZE}
                  sizes="6rem"
                  className="aspect-4/5 w-full object-cover"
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
          onClose={(image) => {
            setZoomed(false);
            show(images.indexOf(image), "instant");
          }}
        />
      )}
    </div>
  );
}

export default function ProductGallery({ productId, productName }) {
  const query = useProductImages(productId);

  if (query.isPending) {
    return (
      <div role="status" className="max-md:-mx-4">
        <span className="sr-only">Đang tải ảnh sản phẩm...</span>
        <Skeleton className={PICTURE_CLASSES} />
      </div>
    );
  }

  if (query.isError) {
    return (
      <>
        <ProductArtwork className={PICTURE_CLASSES} />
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

  if (!query.data.length) {
    return (
      <div className="max-md:-mx-4">
        <ProductArtwork className={PICTURE_CLASSES} />
      </div>
    );
  }
  // The main picture first, the others in their order.
  const images = [...query.data].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  return <Pictures images={images} productName={productName} />;
}
