import React, { useCallback, useRef, useState } from 'react';
import { Alert, Keyboard, StyleSheet, View, type FlatList } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { usePreventRemove } from '@react-navigation/native';

import BannerBackdropPicker from '@/src/components/banner/BannerBackdropPicker';
import BannerCropEditor from '@/src/components/banner/BannerCropEditor';
import BannerEditorHeader from '@/src/components/banner/BannerEditorHeader';
import BannerEmptyMessage from '@/src/components/banner/BannerEmptyMessage';
import BannerGrid from '@/src/components/banner/BannerGrid';
import BannerTitleTile from '@/src/components/banner/BannerTitleTile';
import {
  EDITOR_TOP_GAP,
  PINNED_BOTTOM_GAP,
  SEARCH_TOP_GAP,
  useBannerLayout,
} from '@/src/components/banner/banner-layout';
import LogSearchBar from '@/src/components/log/LogSearchBar';
import { useBackdropOptions } from '@/src/hooks/use-backdrop-options';
import { useBannerDraft } from '@/src/hooks/use-banner-draft';
import { useBannerSearch } from '@/src/hooks/use-banner-search';
import { getApiErrorMessage } from '@/src/lib/api';
import { Colors } from '@/src/lib/colors';
import { seededPick } from '@/src/utils/seeded-pick.utils';
import type { BackdropOption, BannerBackdrop, PickedTitle } from '@/src/types/profile.types';

const NO_OPTIONS: readonly BackdropOption[] = [];

function titleKey(option: BackdropOption): string {
  return `${option.media_type}-${option.tmdb_id}`;
}

function tileBackdropPath(option: BackdropOption, visitSeed: number): string {
  return seededPick(option.backdrop_candidates, visitSeed, titleKey(option)) ?? option.backdrop_path;
}

function showSaveError(error: Error): void {
  Alert.alert('Could not save banner', getApiErrorMessage(error, 'Something went wrong. Please try again.'));
}

export default function ProfileBackdropScreen(): React.JSX.Element {
  const navigation = useNavigation();
  const { searchSideMargin, tileWidth, tileHeight, tileScale } = useBannerLayout();
  const gridRef = useRef<FlatList<BackdropOption>>(null);
  const [visitSeed] = useState(Date.now);
  const [selectedTitle, setSelectedTitle] = useState<PickedTitle | null>(null);

  const resetToTopRated = useCallback((): void => {
    setSelectedTitle(null);
    gridRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const search = useBannerSearch(resetToTopRated);
  const { handleSearchChange, showPickedTitle, restoreTextBeforePick } = search;
  const banner = useBannerDraft(showSaveError);
  const { placeBackdrop } = banner;
  const optionsQ = useBackdropOptions(search.debouncedQuery);
  const { fetchNextPage } = optionsQ;
  const titles = optionsQ.data?.items ?? NO_OPTIONS;

  usePreventRemove(banner.isDirty, ({ data }) => {
    Alert.alert('Discard changes?', 'Your banner changes have not been saved.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
    ]);
  });

  const handleTextEdit = useCallback(
    (text: string): void => {
      setSelectedTitle(null);
      handleSearchChange(text);
    },
    [handleSearchChange],
  );

  const handleTitlePress = useCallback(
    (option: BackdropOption): void => {
      Keyboard.dismiss();
      setSelectedTitle({ mediaType: option.media_type, tmdbId: option.tmdb_id, title: option.title });
      showPickedTitle(option.title);
    },
    [showPickedTitle],
  );

  const handlePickerBack = useCallback((): void => {
    setSelectedTitle(null);
    restoreTextBeforePick();
  }, [restoreTextBeforePick]);

  const handleBackdropSelect = useCallback(
    (backdrop: BannerBackdrop): void => {
      if (selectedTitle !== null) placeBackdrop(selectedTitle, backdrop);
    },
    [placeBackdrop, selectedTitle],
  );

  const handleLoadMore = useCallback((): void => {
    void fetchNextPage();
  }, [fetchNextPage]);

  const handleBack = useCallback((): void => router.back(), []);

  const renderTitle = useCallback(
    (option: BackdropOption): React.ReactElement => (
      <BannerTitleTile
        option={option}
        width={tileWidth}
        height={tileHeight}
        scale={tileScale}
        onPress={handleTitlePress}
      />
    ),
    [handleTitlePress, tileHeight, tileScale, tileWidth],
  );

  const emptyTitles = (
    <BannerEmptyMessage>
      {optionsQ.isError
        ? getApiErrorMessage(optionsQ.error, 'Could not load titles. Please try again.')
        : search.debouncedQuery.length > 0
          ? `No results for '${search.debouncedQuery}'.`
          : 'Rate some titles to see them here, or search above.'}
    </BannerEmptyMessage>
  );

  return (
    <View style={styles.root}>
      <BannerEditorHeader
        isDirty={banner.isDirty}
        isSaving={banner.isSaving}
        onBack={handleBack}
        onSave={banner.save}
      />

      <View style={styles.editor}>
        <BannerCropEditor
          backdrop={banner.editorDraft?.backdrop ?? null}
          initialCrop={banner.editorDraft?.crop ?? null}
          onCropChange={banner.setCrop}
          onRemove={banner.removeBackdrop}
        />
      </View>

      <View style={[styles.search, { marginHorizontal: searchSideMargin }]}>
        <LogSearchBar
          variant="filled"
          placeholder="Search for movies and shows"
          value={search.searchText}
          onChangeText={handleTextEdit}
          onClear={search.handleClearSearch}
        />
      </View>

      <View style={styles.gridArea}>
        <BannerGrid
          ref={gridRef}
          items={titles}
          keyOf={titleKey}
          renderTile={renderTitle}
          isLoading={optionsQ.isPending}
          hasMore={optionsQ.hasNextPage}
          isLoadingMore={optionsQ.isFetchingNextPage}
          onLoadMore={handleLoadMore}
          emptyContent={emptyTitles}
        />
        {selectedTitle !== null ? (
          <BannerBackdropPicker
            title={selectedTitle}
            selectedFilePath={banner.editorDraft?.backdrop.filePath ?? null}
            onBack={handlePickerBack}
            onSelect={handleBackdropSelect}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  editor: {
    marginTop: EDITOR_TOP_GAP,
  },
  search: {
    marginTop: SEARCH_TOP_GAP,
    marginBottom: PINNED_BOTTOM_GAP,
  },
  gridArea: {
    flex: 1,
  },
});
