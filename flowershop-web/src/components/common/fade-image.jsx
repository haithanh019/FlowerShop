"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/utils/cn";
import { getImageLoader } from "@/utils/image-size";

// For pictures from the image host: they fade in when they are complete instead of being drawn line
// by line. The parent gives the background that shows until then.
// The browser asks the host for the size it needs (sizes), never through Next.js. A host that cannot
// do that, or refuses, sends the stored file.
export default function FadeImage({ className, alt, sizes, onError, ...props }) {
  const [loaded, setLoaded] = useState(false);
  const [refused, setRefused] = useState(false);
  const loader = refused ? null : getImageLoader(props.src);
  return (
    <Image
      {...props}
      {...(loader ? { loader, sizes } : { unoptimized: true })}
      alt={alt}
      onLoad={() => setLoaded(true)}
      onError={() => (loader ? setRefused(true) : onError?.())}
      className={cn(
        "transition-[opacity,scale] duration-500 ease-brand motion-reduce:transition-none",
        !loaded && "opacity-0",
        className,
      )}
    />
  );
}
