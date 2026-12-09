import React, { useCallback, useMemo, useRef } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import RatingDisplay from '@/src/components/shared/RatingDisplay';
import { LikeIcon } from '@/src/components/icons/LikeIcon';
import { PosterSkeletonCell } from '@/src/components/library/LoggedPostersSkeleton';
import {
  COLUMNS,
  GAP,
  SCREEN_PADDING,
  usePosterCellSize,
} from '@/src/components/library/poster-grid-layout';
import { Colors, FontFamily } from '@/src/lib/colors';
import { posterUrl } from '@/src/lib/tmdb';
import type { LoggedTitle } from '@/src/types/library.types';

type GridRow =
  | { kind: 'item'; item: LoggedTitle }
  | { kind: 'skeleton'; id: string };

interface PosterCellProps {
  item: LoggedTitle;
  width: number;
  posterHeight: number;
  cellHeight: number;
  onPress: (item: LoggedTitle) => void;
}

const PosterCell = React.memo(function PosterCell({
  item,
  width,
  posterHeight,
  cellHeight,
  onPress,
}: PosterCellProps): React.JSX.Element {
  const uri = posterUrl(item.posterPath, 'w342');
  return (
    <Pressable style={{ width, height: cellHeight }} onPress={() => onPress(item)}>
      <View style={[styles.poster, { width, height: posterHeight }]}>
        {uri ? (
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={0}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.posterFallback]}>
            <Text style={styles.posterFallbackText} numberOfLines={2}>
              {item.title}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.ratingRow}>
        <RatingDisplay
          value={item.ratingValue}
          mediaType={item.mediaType}
          size={10}
          gap={1}
        />
        {item.isLiked ? <LikeIcon size={9} color={Colors.white} /> : null}
        {item.reviewId != null ? (
          <Ionicons name="reader-outline" size={11} color={Colors.white} />
        ) : null}
      </View>
    </Pressable>
  );
});

interface LoggedPostersGridProps {
  items: LoggedTitle[];
  total: number;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  onItemPress: (item: LoggedTitle) => void;
  ListHeaderComponent?: React.ReactElement | null;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

const MAX_SKELETON_BUFFER = COLUMNS * 8;

export function LoggedPostersGrid({
  items,
  total,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onItemPress,
  ListHeaderComponent,
  contentContainerStyle,
}: LoggedPostersGridProps): React.JSX.Element {
  const { width: itemWidth, posterHeight, cellHeight } = usePosterCellSize();

  const data = useMemo<GridRow[]>(() => {
    const rows: GridRow[] = items.map((item) => ({ kind: 'item', item }));
    const remaining = Math.min(
      Math.max(total - items.length, 0),
      MAX_SKELETON_BUFFER,
    );
    for (let i = 0; i < remaining; i++) {
      rows.push({ kind: 'skeleton', id: `skeleton-${items.length + i}` });
    }
    return rows;
  }, [items, total]);

  const loadMoreRef = useRef<() => void>(() => undefined);
  loadMoreRef.current = (): void => {
    if (hasNextPage && !isFetchingNextPage) onLoadMore();
  };

  const handleEndReached = useCallback((): void => {
    loadMoreRef.current();
  }, []);

  const keyExtractor = useCallback(
    (row: GridRow): string =>
      row.kind === 'item' ? `item-${row.item.ratingId}` : row.id,
    [],
  );

  const renderItem = useCallback(
    ({ item: row }: { item: GridRow }): React.JSX.Element => {
      if (row.kind === 'skeleton') {
        return (
          <PosterSkeletonCell
            width={itemWidth}
            posterHeight={posterHeight}
            cellHeight={cellHeight}
          />
        );
      }
      return (
        <PosterCell
          item={row.item}
          width={itemWidth}
          posterHeight={posterHeight}
          cellHeight={cellHeight}
          onPress={onItemPress}
        />
      );
    },
    [itemWidth, posterHeight, cellHeight, onItemPress],
  );

  return (
    <FlatList
      data={data}
      keyExtractor={keyExtractor}
      numColumns={COLUMNS}
      style={styles.list}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={ListHeaderComponent}
      columnWrapperStyle={styles.column}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      onEndReached={handleEndReached}
      onEndReachedThreshold={1.2}
      initialNumToRender={COLUMNS * 6}
      maxToRenderPerBatch={COLUMNS * 4}
      renderItem={renderItem}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
  },
  column: {
    gap: GAP,
    marginBottom: GAP,
  },
  poster: {
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
  },
  posterFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  posterFallbackText: {
    color: Colors.textMuted,
    fontFamily: FontFamily.medium,
    fontSize: 11,
    textAlign: 'center',
  },
  ratingRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
