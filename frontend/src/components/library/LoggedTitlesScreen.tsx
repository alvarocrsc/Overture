import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import {
  Colors,
  FontFamily,
  LetterSpacing,
  TAB_BAR_BOTTOM_OFFSET,
  TAB_BAR_HEIGHT,
} from '@/src/lib/colors';
import { useAuth } from '@/src/context/AuthContext';
import { useLoggedTitles } from '@/src/hooks/use-logged-titles';
import { ListFilters } from '@/src/components/lists/ListFilters';
import { LoggedPostersGrid } from '@/src/components/library/LoggedPostersGrid';
import { LoggedPostersSkeleton } from '@/src/components/library/LoggedPostersSkeleton';
import type { LoggedTitle } from '@/src/types/library.types';
import type { ListViewMode, MediaType } from '@/src/types/lists.types';

const COPY: Record<MediaType, { title: string; empty: string }> = {
  film: { title: 'Films', empty: 'No films logged yet.' },
  series: { title: 'Series', empty: 'No series logged yet.' },
};

interface LoggedTitlesScreenProps {
  mediaType: MediaType;
}

export function LoggedTitlesScreen({
  mediaType,
}: LoggedTitlesScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const copy = COPY[mediaType];

  const query = useLoggedTitles(user?.id, mediaType);
  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  const [viewMode] = useState<ListViewMode>('posters');

  const handleItemPress = useCallback((item: LoggedTitle): void => {
    router.push({
      pathname: '/review/[id]',
      params:
        item.reviewId != null
          ? { id: String(item.reviewId), source: 'review' }
          : { id: String(item.ratingId), source: 'rating' },
    });
  }, []);

  const handleLoadMore = useCallback((): void => {
    void query.fetchNextPage();
  }, [query]);

  const contentPadding = {
    paddingBottom: insets.bottom + TAB_BAR_BOTTOM_OFFSET + TAB_BAR_HEIGHT + 24,
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={26} color={Colors.white} />
        </Pressable>
        <Text style={styles.title}>{copy.title}</Text>
      </View>

      <View style={styles.filtersWrap}>
        <ListFilters
          viewMode={viewMode}
          onViewModeToggle={() => undefined}
        />
      </View>

      {query.isLoading ? (
        <LoggedPostersSkeleton count={12} />
      ) : query.isError ? (
        <View style={styles.center}>
          <Text style={styles.muted}>Could not load your {copy.title.toLowerCase()}.</Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.muted}>{copy.empty}</Text>
        </View>
      ) : (
        <LoggedPostersGrid
          items={items}
          total={total}
          hasNextPage={query.hasNextPage}
          isFetchingNextPage={query.isFetchingNextPage}
          onLoadMore={handleLoadMore}
          onItemPress={handleItemPress}
          contentContainerStyle={contentPadding}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButton: {
    position: 'absolute',
    left: 14,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: 24,
    color: Colors.white,
    letterSpacing: LetterSpacing.tight,
  },
  filtersWrap: {
    alignItems: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  muted: {
    fontFamily: FontFamily.medium,
    fontSize: 14,
    color: Colors.textMuted,
  },
});
