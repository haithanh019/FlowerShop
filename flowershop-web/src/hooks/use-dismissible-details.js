import { useEffect, useRef } from "react";

// A <details> that works as a menu: it closes on a press outside it, when the focus moves on, and
// on Escape, wherever the focus is.
export function useDismissibleDetails() {
  const ref = useRef(null);

  useEffect(() => {
    function closeOutside(event) {
      const details = ref.current;
      if (details?.open && !details.contains(event.target)) details.open = false;
    }
    function closeOnEscape(event) {
      const details = ref.current;
      if (event.key !== "Escape" || !details?.open) return;
      event.preventDefault();
      details.open = false;
      details.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return ref;
}
