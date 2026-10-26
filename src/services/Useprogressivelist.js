import { useEffect, useRef, useState } from "react";

// Renders long lists in small chunks instead of mounting hundreds of rows at once.
// Usage:
//   const { limit, sentinelRef } = useProgressiveList(items.length, resetKey);
//   items.slice(0, limit).map(...)
//   {limit < items.length && <div ref={sentinelRef} className="h-10" />}
export function useProgressiveList(total, resetKey = "", page = 40) {
  const [limit, setLimit] = useState(page);
  const sentinelRef = useRef(null);

  // Start from the first chunk again whenever the list changes (new folder, new search...).
  useEffect(() => {
    setLimit(page);
  }, [resetKey, page]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || limit >= total) return;

    if (typeof IntersectionObserver === "undefined") {
      setLimit(total);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setLimit((current) => current + page);
      },
      { rootMargin: "500px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [limit, total, page]);

  return { limit, sentinelRef };
}