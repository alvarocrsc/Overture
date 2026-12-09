import {
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import { pollImportJob, uploadImportFile } from '@/src/services/import.service';
import type { ImportJob } from '@/src/types/import.types';

export function useUploadImport(): UseMutationResult<number, Error, string> {
  return useMutation({
    mutationFn: (zipUri: string): Promise<number> => uploadImportFile(zipUri),
  });
}

export function useImportJobStatus(jobId: number | null): UseQueryResult<ImportJob> {
  return useQuery({
    queryKey: ['import-job', jobId],
    queryFn: () => {
      if (jobId == null) return Promise.reject(new Error('jobId is null'));
      return pollImportJob(jobId);
    },
    enabled: jobId != null,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === 'completed' || status === 'failed') return false;
      return 2000;
    },
    staleTime: 0,
  });
}
