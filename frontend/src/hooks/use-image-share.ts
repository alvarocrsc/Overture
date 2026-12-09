import { useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import * as Haptics from 'expo-haptics';

import { shareTmdbImage } from '@/src/services/image-share.service';

export function useImageShare(): (tmdbFilePath: string) => void {
  const pendingRef = useRef(false);

  return useCallback((tmdbFilePath: string): void => {
    if (pendingRef.current) return;
    pendingRef.current = true;

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
      () => undefined,
    );

    shareTmdbImage(tmdbFilePath)
      .catch(() => {
        Alert.alert('Could not share image', 'Please try again.');
      })
      .finally(() => {
        pendingRef.current = false;
      });
  }, []);
}
