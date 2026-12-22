import { useEffect, useState } from "react";

// Width of an element in CSS pixels, kept up to date when the layout changes.
export default function useWidth(ref) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!ref.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}
