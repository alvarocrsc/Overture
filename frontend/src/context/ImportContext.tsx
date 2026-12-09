import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { useImportJobStatus } from '@/src/hooks/use-import';
import type { ImportJob } from '@/src/types/import.types';

const IMPORT_AFFECTED_QUERY_KEYS = [
  'profile',
  'stats',
  'rating-distribution',
  'user-favorites',
  'films',
  'ratings',
  'watchlist',
  'logged',
  'recent-activity',
  'divides',
  'friends-activity',
] as const;

export interface ImportContextType {
  job: ImportJob | null;
  isTracking: boolean;
  startTracking: (jobId: number) => void;
  clearTracking: () => void;
}

const ImportContext = createContext<ImportContextType | null>(null);

export function useImport(): ImportContextType {
  const ctx = useContext(ImportContext);
  if (!ctx) {
    throw new Error('useImport must be used within an ImportProvider');
  }
  return ctx;
}

export default function ImportProvider({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const queryClient = useQueryClient();
  const [activeJobId, setActiveJobId] = useState<number | null>(null);
  const { data } = useImportJobStatus(activeJobId);

  const refreshedJobId = useRef<number | null>(null);
  useEffect(() => {
    if (!data) return;
    if (data.status !== 'completed' && data.status !== 'failed') return;
    if (refreshedJobId.current === data.id) return;
    refreshedJobId.current = data.id;
    for (const key of IMPORT_AFFECTED_QUERY_KEYS) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }, [data, queryClient]);

  const startTracking = useCallback((jobId: number): void => {
    setActiveJobId(jobId);
  }, []);

  const clearTracking = useCallback((): void => {
    setActiveJobId(null);
  }, []);

  const value: ImportContextType = {
    job: data ?? null,
    isTracking: activeJobId !== null,
    startTracking,
    clearTracking,
  };

  return (
    <ImportContext.Provider value={value}>{children}</ImportContext.Provider>
  );
}
