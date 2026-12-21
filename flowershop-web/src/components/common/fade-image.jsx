"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/utils/cn";

// For pictures from the image host: they fade in when they are complete instead of being drawn line
// by line. The parent gives the background that shows until then.
// unoptimized: the host already serves the file; never proxy remote URLs through Next.js.
export default function FadeImage({ className, alt, ...props }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Image
      {...props}
      alt={alt}
      unoptimized
      onLoad={() => setLoaded(true)}
      className={cn(
        "transition-[opacity,scale] duration-500 ease-brand motion-reduce:transition-none",
        !loaded && "opacity-0",
        className,
      )}
    />
  );
}
