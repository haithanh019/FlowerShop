"use client";

import { useCallback, useRef, useState } from "react";

// A row of full-width slides that the browser scrolls. The index follows the scroll position, so
// buttons and swiping always agree. After the last slide comes the first one.
export function useSlides(count) {
  const track = useRef(null);
  const [index, setIndex] = useState(0);

  const show = useCallback(
    (next, behavior) => {
      const { clientWidth } = track.current;
      track.current.scrollTo({ left: ((next + count) % count) * clientWidth, behavior });
    },
    [count],
  );
  function handleScroll({ currentTarget }) {
    setIndex(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth));
  }

  return [track, index, show, handleScroll];
}
