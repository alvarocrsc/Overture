import { useCallback, useEffect, useRef, useState } from 'react';

const SEARCH_DEBOUNCE_MS = 400;

export interface BannerSearch {
  searchText: string;
  debouncedQuery: string;
  handleSearchChange: (text: string) => void;
  handleClearSearch: () => void;
  showPickedTitle: (title: string) => void;
}

export function useBannerSearch(onReset: () => void): BannerSearch {
  const [searchText, setSearchText] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleClearSearch = useCallback((): void => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSearchText('');
    setDebouncedQuery('');
    onReset();
  }, [onReset]);

  const handleSearchChange = useCallback(
    (text: string): void => {
      if (text.length === 0) {
        handleClearSearch();
        return;
      }
      setSearchText(text);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => setDebouncedQuery(text.trim()), SEARCH_DEBOUNCE_MS);
    },
    [handleClearSearch],
  );

  return { searchText, debouncedQuery, handleSearchChange, handleClearSearch, showPickedTitle: setSearchText };
}
