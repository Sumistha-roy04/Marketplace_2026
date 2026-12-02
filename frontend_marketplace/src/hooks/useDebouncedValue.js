// Returns `value` only after it has stopped changing for `delay` ms,
// so typing a price doesn't fire a request on every keystroke.
import { useEffect, useState } from "react";

export function useDebouncedValue(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
