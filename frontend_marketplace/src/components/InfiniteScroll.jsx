// Calls onLoadMore when the sentinel at the bottom of a list scrolls into view.
// Also shows a "Load more" button as a fallback (and for keyboard users).
import { useEffect, useRef } from "react";

export default function InfiniteScroll({ hasMore, loading, onLoadMore }) {
  const sentinelRef = useRef(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) onLoadMore();
      },
      { rootMargin: "400px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore]);

  if (!hasMore && !loading) return null;

  return (
    <div ref={sentinelRef} className="flex justify-center py-8">
      {loading ? (
        <span className="text-sm text-slate-500" role="status">Loading more…</span>
      ) : (
        <button
          type="button"
          onClick={onLoadMore}
          className="rounded-full border border-brand-600 px-5 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
        >
          Load more
        </button>
      )}
    </div>
  );
}
