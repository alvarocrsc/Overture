import React, { useCallback } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View, type ListRenderItem } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GRID_GAP, useBannerLayout } from '@/src/components/banner/banner-layout';
import { Colors, Radius, TAB_BAR_BOTTOM_OFFSET, TAB_BAR_HEIGHT } from '@/src/lib/colors';

const COLUMNS = 2;
const SKELETON_TILE_COUNT = 8;
const SKELETON_KEYS = Array.from({ length: SKELETON_TILE_COUNT }, (_, index) => `skeleton-${index}`);
const BOTTOM_EXTRA_SPACE = 24;

interface BannerGridProps<T> {
  ref?: React.Ref<FlatList<T>>;
  items: readonly T[];
  keyOf: (item: T) => string;
  renderTile: (item: T, index: number) => React.ReactElement;
  isLoading: boolean;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  emptyContent?: React.ReactElement | null;
}

export default function BannerGrid<T>({
  ref,
  items,
  keyOf,
  renderTile,
  isLoading,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  emptyContent = null,
}: BannerGridProps<T>): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { tileWidth, tileHeight } = useBannerLayout();
  const rowLength = tileHeight + GRID_GAP;

  const renderItem = useCallback<ListRenderItem<T>>(
    ({ item, index }) => renderTile(item, index),
    [renderTile],
  );

  const getItemLayout = useCallback(
    (_data: ArrayLike<T> | null | undefined, rowIndex: number) => ({
      length: rowLength,
      offset: GRID_GAP + rowLength * rowIndex,
      index: rowIndex,
    }),
    [rowLength],
  );

  const handleEndReached = useCallback((): void => {
    if (hasMore && !isLoadingMore) onLoadMore?.();
  }, [hasMore, isLoadingMore, onLoadMore]);

  const skeleton = (
    <View style={styles.skeletonGrid}>
      {SKELETON_KEYS.map((key) => (
        <View key={key} style={[styles.skeletonTile, { width: tileWidth, height: tileHeight }]} />
      ))}
    </View>
  );

  return (
    <FlatList
      ref={ref}
      data={items}
      keyExtractor={keyOf}
      renderItem={renderItem}
      numColumns={COLUMNS}
      columnWrapperStyle={styles.row}
      getItemLayout={getItemLayout}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + TAB_BAR_BOTTOM_OFFSET + BOTTOM_EXTRA_SPACE },
      ]}
      ListEmptyComponent={isLoading ? skeleton : emptyContent}
      ListFooterComponent={
        isLoadingMore ? <ActivityIndicator color={Colors.accentBlue} style={styles.footer} /> : null
      }
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.5}
      initialNumToRender={SKELETON_TILE_COUNT}
      windowSize={7}
      removeClippedSubviews
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: GRID_GAP,
    paddingHorizontal: GRID_GAP,
  },
  row: {
    gap: GRID_GAP,
    marginBottom: GRID_GAP,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GRID_GAP,
  },
  skeletonTile: {
    borderRadius: Radius.bannerTile,
    backgroundColor: Colors.skeleton,
  },
  footer: {
    paddingVertical: 20,
  },
});
