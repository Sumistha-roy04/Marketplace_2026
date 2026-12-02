// Loads products page by page from the API for a given set of filters.
// Changing any filter starts again from page 1; loadMore() appends the next page.
import { useCallback, useEffect, useRef, useState } from "react";
import { productAPI } from "../services/api.js";

const PAGE_SIZE = 12;

// Pass { skip: true } to hold off fetching (e.g. while smart search works out the filters).
export function useProductFeed(filters, { skip = false } = {}) {
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Stable key so a new object with the same values doesn't refetch
  const filterKey = JSON.stringify(filters);
  const requestId = useRef(0);

  const fetchPage = useCallback(
    async (pageToLoad, replace) => {
      const id = ++requestId.current;
      setLoading(true);
      setError(null);
      try {
        const res = await productAPI.getAllProducts({ ...JSON.parse(filterKey), page: pageToLoad, limit: PAGE_SIZE });
        if (id !== requestId.current) return; // a newer request won
        const data = res.data || {};
        setProducts((prev) => (replace ? data.products || [] : [...prev, ...(data.products || [])]));
        setPage(data.page || pageToLoad);
        setTotal(data.total ?? 0);
        setHasMore(Boolean(data.hasMore));
      } catch (err) {
        if (id !== requestId.current) return;
        setError(err);
        if (replace) setProducts([]);
        setHasMore(false);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [filterKey]
  );

  useEffect(() => {
    if (skip) {
      requestId.current += 1; // ignore any request still in flight
      setLoading(true);
      return;
    }
    fetchPage(1, true);
  }, [fetchPage, skip]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) fetchPage(page + 1, false);
  }, [loading, hasMore, page, fetchPage]);

  return { products, total, hasMore, loading, error, loadMore, retry: () => fetchPage(1, true) };
}
