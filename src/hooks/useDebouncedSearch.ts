import { useEffect, useRef, useState } from 'react';

const DEFAULT_MIN_LENGTH = 3;
const DEFAULT_DEBOUNCE_MS = 300;

interface UseDebouncedSearchOptions {
  minLength?: number;
  debounceMs?: number;
  /** Search to start with, e.g. when returning to a list that was already filtered. */
  initialSearch?: string;
  /**
   * Called only when `search` actually changes, synchronously in the same debounce tick that updates `search`, so
   * callers can batch extra state (e.g. resetting a page number) into the
   * same React render instead of a separate effect — avoiding an extra
   * render/fetch cycle with a stale value in between.
   */
  onChange?: (search: string) => void;
}

/** Debounces free-typed input into a `search` value, gated by a minimum length. */
export function useDebouncedSearch({
  minLength = DEFAULT_MIN_LENGTH,
  debounceMs = DEFAULT_DEBOUNCE_MS,
  initialSearch = '',
  onChange,
}: UseDebouncedSearchOptions = {}) {
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const searchRef = useRef(search);
  searchRef.current = search;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      const next = trimmed.length >= minLength ? trimmed : '';
      if (next !== searchRef.current) {
        setSearch(next);
        onChangeRef.current?.(next);
      }
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [searchInput, minLength, debounceMs]);

  return { searchInput, setSearchInput, search };
}
