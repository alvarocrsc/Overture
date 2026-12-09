import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import api from '@/src/lib/api';
import type { StatsPeriod, StatsResponse } from '@/src/types/stats.types';

export type { StatsPeriod };

interface StatsApiResponse {
  data: StatsResponse;
}

export function useStats(period: StatsPeriod): UseQueryResult<StatsResponse> {
  return useQuery({
    queryKey: ['stats', period],
    queryFn: async (): Promise<StatsResponse> => {
      const res = await api.get<StatsApiResponse>('/stats/me', {
        params: { period },
      });
      return res.data.data;
    },
    staleTime: 2 * 60 * 1000,
  });
}
