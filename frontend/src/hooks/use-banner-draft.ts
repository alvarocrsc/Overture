import { useCallback, useMemo, useState } from 'react';

import { useMyProfile } from '@/src/hooks/use-profile';
import { useClearProfileBanner, useSaveProfileBanner } from '@/src/hooks/use-update-profile-backdrop';
import { centeredCrop } from '@/src/utils/banner-crop.utils';
import { bannerToDraft, draftMatchesBanner, draftToPayload } from '@/src/utils/banner-draft.utils';
import type { BannerBackdrop, BannerDraft, NormalizedCrop, PickedTitle } from '@/src/types/profile.types';

export interface BannerDraftState {
  editorDraft: BannerDraft | null;
  isDirty: boolean;
  isSaving: boolean;
  setCrop: (crop: NormalizedCrop) => void;
  placeBackdrop: (title: PickedTitle, backdrop: BannerBackdrop) => void;
  removeBackdrop: () => void;
  save: () => void;
}

export function useBannerDraft(onSaveError: (error: Error) => void): BannerDraftState {
  const profileQ = useMyProfile();
  const saved = profileQ.data?.profile_banner ?? null;
  const savedDraft = useMemo(() => bannerToDraft(saved), [saved]);
  const [draft, setDraft] = useState<BannerDraft | null | undefined>(undefined);
  const { mutate: saveBanner, isPending: isSavePending } = useSaveProfileBanner();
  const { mutate: clearBanner, isPending: isClearPending } = useClearProfileBanner();

  const editorDraft = draft === undefined ? savedDraft : draft;
  const isDirty = draft !== undefined && !draftMatchesBanner(draft, saved);
  const isSaving = isSavePending || isClearPending;

  const setCrop = useCallback(
    (crop: NormalizedCrop): void => {
      setDraft((current) => {
        const base = current === undefined ? savedDraft : current;
        return base === null ? current : { ...base, crop };
      });
    },
    [savedDraft],
  );

  const placeBackdrop = useCallback(
    (title: PickedTitle, backdrop: BannerBackdrop): void => {
      setDraft((current) => {
        const base = current === undefined ? savedDraft : current;
        if (base?.backdrop.filePath === backdrop.file_path) return current;
        return {
          mediaType: title.mediaType,
          tmdbId: title.tmdbId,
          backdrop: { filePath: backdrop.file_path, width: backdrop.width, height: backdrop.height },
          crop: centeredCrop(backdrop.width, backdrop.height),
        };
      });
    },
    [savedDraft],
  );

  const removeBackdrop = useCallback((): void => setDraft(null), []);

  const save = useCallback((): void => {
    if (draft === undefined) return;
    const callbacks = {
      onSuccess: (): void => setDraft((current) => (current === draft ? undefined : current)),
      onError: onSaveError,
    };
    if (draft === null) clearBanner(undefined, callbacks);
    else saveBanner(draftToPayload(draft), callbacks);
  }, [clearBanner, draft, onSaveError, saveBanner]);

  return { editorDraft, isDirty, isSaving, setCrop, placeBackdrop, removeBackdrop, save };
}
