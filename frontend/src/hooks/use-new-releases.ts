import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import api from '@/src/lib/api';

export interface NewRelease {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
}

interface NewReleasesResponse {
  data: NewRelease[];
}

export function useNewFilms(): UseQueryResult<NewRelease[]> {
  return useQuery({
    queryKey: ['films', 'new-releases'],
    queryFn: async () => {
      const response = await api.get<NewReleasesResponse>('/films/new-releases');
      return response.data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useNewSeries(): UseQueryResult<NewRelease[]> {
  return useQuery({
    queryKey: ['series', 'new-releases'],
    queryFn: async () => {
      const response = await api.get<NewReleasesResponse>('/series/new-releases');
      return response.data.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
