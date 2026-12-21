"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Icon from "@/components/ui/icon";
import { useSlides } from "@/hooks/use-slides";

const SIZE = 1600;
const CONTROL_CLASSES =
  "absolute grid size-11 place-items-center rounded-full bg-surface text-primary hover:bg-blush";

// Every picture as large as the screen allows. onClose gets the picture that was open last.
export default function ProductLightbox({ images, start, productName, onClose }) {
  const dialog = useRef(null);
  const [track, index, show, handleScroll] = useSlides(images.length);
  const many = images.length > 1;

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    show(start, "instant");
  }, [start, show]);

  function handleKeyDown(event) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step || !many) return;
    event.preventDefault();
    show(index + step);
  }

  return (
    // Closing the native dialog, also with Escape, gives the focus back before it is removed.
    <dialog
      ref={dialog}
      aria-label={`Ảnh ${productName}`}
      onClose={() => onClose(images[index])}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 m-0 size-full animate-appear max-h-none max-w-none overflow-hidden bg-deep text-white [--color-focus:var(--color-on-deep)]"
    >
      <ul
        ref={track}
        onScroll={handleScroll}
        className="flex size-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-contain scroll-smooth motion-reduce:scroll-auto"
      >
        {images.map((image, position) => (
          <li key={image.id} className="size-full shrink-0 snap-start p-2 py-16 sm:px-20">
            <Image
              src={image.url}
              alt={many ? `${productName} – ảnh lớn ${position + 1}/${images.length}` : productName}
              width={SIZE}
              height={SIZE}
              unoptimized
              loading="eager"
              className="size-full object-contain"
            />
          </li>
        ))}
      </ul>
      <button
        type="button"
        aria-label="Đóng ảnh"
        onClick={() => dialog.current.close()}
        className={`${CONTROL_CLASSES} top-3 right-3`}
      >
        <Icon name="close" />
      </button>
      {many && (
        <>
          <button
            type="button"
            aria-label="Ảnh trước"
            onClick={() => show(index - 1)}
            className={`${CONTROL_CLASSES} bottom-3 left-3 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2`}
          >
            <Icon name="chevron" className="size-5 rotate-180" />
          </button>
          <button
            type="button"
            aria-label="Ảnh tiếp theo"
            onClick={() => show(index + 1)}
            className={`${CONTROL_CLASSES} right-3 bottom-3 sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2`}
          >
            <Icon name="chevron" />
          </button>
          <p aria-live="polite" className="absolute inset-x-0 bottom-5 mx-auto w-fit text-sm">
            {index + 1} / {images.length}
          </p>
        </>
      )}
    </dialog>
  );
}
