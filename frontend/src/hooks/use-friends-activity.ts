import { useQuery } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import api from '@/src/lib/api';

export interface FriendsActivityRow {
  id: number;
  user_id: number;
  username: string;
  avatar_url: string | null;
  rating: number;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  has_review: boolean;
  review_id: number | null;
  media_type: 'film' | 'series';
}

interface FriendsActivityResponse {
  data: FriendsActivityRow[];
}

export function useFriendsActivity(type: 'film' | 'series'): UseQueryResult<FriendsActivityRow[]> {
  return useQuery({
    queryKey: ['friends-activity', type],
    queryFn: async (): Promise<FriendsActivityRow[]> => {
      const res = await api.get<FriendsActivityResponse>('/users/me/friends-activity', {
        params: { type },
      });
      return res.data.data;
    },
    staleTime: 60 * 1000,
  });
}
