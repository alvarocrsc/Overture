import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';

import api from '@/src/lib/api';
import type { BackdropOption, UserProfile } from '@/src/types/profile.types';

interface ProfileResponse {
  data: UserProfile;
}

export type ProfileBackdropSelection = Pick<
  BackdropOption,
  'tmdb_id' | 'media_type'
> | null;

export function useUpdateProfileBackdrop(): UseMutationResult<
  UserProfile,
  Error,
  ProfileBackdropSelection
> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      selection: ProfileBackdropSelection,
    ): Promise<UserProfile> => {
      const res = await api.put<ProfileResponse>('/users/me', {
        profile_backdrop_tmdb_id: selection?.tmdb_id ?? null,
        ...(selection ? { profile_backdrop_media_type: selection.media_type } : {}),
      });
      return res.data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
