import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDebouncedSearch } from './useDebouncedSearch';

/** Where the user was in a list. Travels as router state so returning to the list restores it. */
export interface ListState {
  pageNumber: number;
  search: string;
}

function readListState(state: unknown): ListState {
  const { pageNumber, search } = (state ?? {}) as Partial<Record<keyof ListState, unknown>>;
  return {
    pageNumber: Number.isInteger(pageNumber) && (pageNumber as number) > 0 ? (pageNumber as number) : 1,
    search: typeof search === 'string' ? search : '',
  };
}

/**
 * Page number and search for a list page, remembered on the list's own history entry so the
 * browser's back button restores them. Pass `listState` as the `state` of links to a
 * detail/edit page, which hands it back on its link to the list. Kept out of the URL because
 * a search term can be a patient's name.
 */
export function useListState() {
  const location = useLocation();
  const navigate = useNavigate();
  const [initial] = useState(() => readListState(location.state));
  const [pageNumber, setPageNumber] = useState(initial.pageNumber);
  const { searchInput, setSearchInput, search } = useDebouncedSearch({
    initialSearch: initial.search,
    onChange: () => setPageNumber(1),
  });
  const listState = useMemo<ListState>(() => ({ pageNumber, search }), [pageNumber, search]);

  useEffect(() => {
    const saved = readListState(location.state);
    if (saved.pageNumber !== listState.pageNumber || saved.search !== listState.search) {
      navigate(location.pathname, { replace: true, state: listState });
    }
  }, [location.pathname, location.state, listState, navigate]);

  return { pageNumber, setPageNumber, searchInput, setSearchInput, search, listState };
}
