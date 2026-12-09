import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

export type LogMediaType = 'film' | 'series';

export interface LogEpisodeInfo {
  seasonNumber: number;
  episodeNumber: number;
}

interface LogTitleInfo {
  tmdbId: number;
  mediaType: LogMediaType;
  title: string;
  year: string | null;
  director: string | null;
  posterPath: string | null;
  availableBackdrops: string[];
  episode: LogEpisodeInfo | null;
}

interface LogUserInput {
  rating: number;
  watchedOn: Date;
  reviewBody: string;
  selectedBackdropPaths: string[];
  isRewatch: boolean;
}

export interface LogContextValue extends LogTitleInfo, LogUserInput {
  setRating: (v: number) => void;
  setWatchedOn: (d: Date) => void;
  setReviewBody: (s: string) => void;
  toggleBackdrop: (path: string) => void;
  setIsRewatch: (v: boolean) => void;
  reset: () => void;
}

const MAX_BACKDROPS = 10;
const DEFAULT_RATING = 5.0;

const LogContext = createContext<LogContextValue | null>(null);

export function useLog(): LogContextValue {
  const ctx = useContext(LogContext);
  if (!ctx) {
    throw new Error('useLog must be used within a LogProvider');
  }
  return ctx;
}

interface LogProviderProps extends LogTitleInfo {
  children: React.ReactNode;
}

export function LogProvider({
  tmdbId,
  mediaType,
  title,
  year,
  director,
  posterPath,
  availableBackdrops,
  episode,
  children,
}: LogProviderProps): React.JSX.Element {
  const [input, setInput] = useState<LogUserInput>(() => ({
    rating: DEFAULT_RATING,
    watchedOn: new Date(),
    reviewBody: '',
    selectedBackdropPaths: [],
    isRewatch: false,
  }));

  const setRating = useCallback((v: number): void => {
    setInput((prev) => ({ ...prev, rating: v }));
  }, []);

  const setWatchedOn = useCallback((d: Date): void => {
    setInput((prev) => ({ ...prev, watchedOn: d }));
  }, []);

  const setReviewBody = useCallback((s: string): void => {
    setInput((prev) => ({ ...prev, reviewBody: s }));
  }, []);

  const setIsRewatch = useCallback((v: boolean): void => {
    setInput((prev) => ({ ...prev, isRewatch: v }));
  }, []);

  const toggleBackdrop = useCallback((path: string): void => {
    setInput((prev) => {
      const exists = prev.selectedBackdropPaths.includes(path);
      if (exists) {
        return {
          ...prev,
          selectedBackdropPaths: prev.selectedBackdropPaths.filter(
            (p) => p !== path,
          ),
        };
      }
      if (prev.selectedBackdropPaths.length >= MAX_BACKDROPS) {
        return prev;
      }
      return {
        ...prev,
        selectedBackdropPaths: [...prev.selectedBackdropPaths, path],
      };
    });
  }, []);

  const reset = useCallback((): void => {
    setInput({
      rating: DEFAULT_RATING,
      watchedOn: new Date(),
      reviewBody: '',
      selectedBackdropPaths: [],
      isRewatch: false,
    });
  }, []);

  const value = useMemo<LogContextValue>(
    () => ({
      tmdbId,
      mediaType,
      title,
      year,
      director,
      posterPath,
      availableBackdrops,
      episode,
      rating: input.rating,
      watchedOn: input.watchedOn,
      reviewBody: input.reviewBody,
      selectedBackdropPaths: input.selectedBackdropPaths,
      isRewatch: input.isRewatch,
      setRating,
      setWatchedOn,
      setReviewBody,
      setIsRewatch,
      toggleBackdrop,
      reset,
    }),
    [
      tmdbId,
      mediaType,
      title,
      year,
      director,
      posterPath,
      availableBackdrops,
      episode,
      input,
      setRating,
      setWatchedOn,
      setReviewBody,
      setIsRewatch,
      toggleBackdrop,
      reset,
    ],
  );

  return <LogContext.Provider value={value}>{children}</LogContext.Provider>;
}
