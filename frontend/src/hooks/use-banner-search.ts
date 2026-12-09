import { useCallback, useEffect, useRef, useState } from 'react';

const SEARCH_DEBOUNCE_MS = 400;

export interface BannerSearch {
  searchText: string;
  debouncedQuery: string;
  handleSearchChange: (text: string) => void;
  handleClearSearch: () => void;
  showPickedTitle: (title: string) => void;
  restoreTextBeforePick: () => void;
}

export function useBannerSearch(onReset: () => void): BannerSearch {
  const [searchText, setSearchText] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestTextRef = useRef('');
  const textBeforePickRef = useRef('');

  const writeText = useCallback((text: string): void => {
    latestTextRef.current = text;
    setSearchText(text);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleClearSearch = useCallback((): void => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    writeText('');
    setDebouncedQuery('');
    onReset();
  }, [onReset, writeText]);

  const handleSearchChange = useCallback(
    (text: string): void => {
      if (text.length === 0) {
        handleClearSearch();
        return;
      }
      writeText(text);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => setDebouncedQuery(text.trim()), SEARCH_DEBOUNCE_MS);
    },
    [handleClearSearch, writeText],
  );

  const showPickedTitle = useCallback(
    (title: string): void => {
      textBeforePickRef.current = latestTextRef.current;
      writeText(title);
    },
    [writeText],
  );

  const restoreTextBeforePick = useCallback((): void => {
    writeText(textBeforePickRef.current);
  }, [writeText]);

  return { searchText, debouncedQuery, handleSearchChange, handleClearSearch, showPickedTitle, restoreTextBeforePick };
}
