import { useCallback } from 'react';
import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';

import api from '@/src/lib/api';
import { useAuth } from '@/src/context/AuthContext';
import type { SaveProfileBannerPayload, UserProfile } from '@/src/types/profile.types';

interface ProfileResponse {
  data: UserProfile;
}

export async function saveProfileBanner(payload: SaveProfileBannerPayload): Promise<UserProfile> {
  const res = await api.put<ProfileResponse>('/users/me/profile-banner', payload);
  return res.data.data;
}

export async function clearProfileBanner(): Promise<UserProfile> {
  const res = await api.delete<ProfileResponse>('/users/me/profile-banner');
  return res.data.data;
}

function useStoreMyProfile(): (profile: UserProfile) => void {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id;

  return useCallback(
    (profile: UserProfile): void => {
      queryClient.setQueryData(['profile', 'me', userId], profile);
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    [queryClient, userId],
  );
}

export function useSaveProfileBanner(): UseMutationResult<UserProfile, Error, SaveProfileBannerPayload> {
  const storeMyProfile = useStoreMyProfile();
  return useMutation({ mutationFn: saveProfileBanner, onSuccess: storeMyProfile });
}

export function useClearProfileBanner(): UseMutationResult<UserProfile, Error, void> {
  const storeMyProfile = useStoreMyProfile();
  return useMutation({ mutationFn: clearProfileBanner, onSuccess: storeMyProfile });
}
