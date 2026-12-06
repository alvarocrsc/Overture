import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily } from '@/src/lib/colors';
import SectionDivider from './SectionDivider';
import RatingDisplay from '@/src/components/shared/RatingDisplay';
import { posterUrl } from '@/src/lib/tmdb';
import { SCREEN_PADDING_H, useLayout } from '@/src/lib/layout';
import type { RecentActivityItem } from '@/src/types/profile.types';

interface RecentActivityRowProps {
  items: RecentActivityItem[];
  onPressItem?: (item: RecentActivityItem) => void;
}

const MAX_ITEMS = 4;

/**
 * "RECENT ACTIVITY" header + up to 4 poster cards with their star
 * rating below. A rewatch icon overlays cards where `is_rewatch` is
 * true.
 */
export default function RecentActivityRow({
  items,
  onPressItem,
}: RecentActivityRowProps): React.JSX.Element {
  const slots = items.slice(0, MAX_ITEMS);
  const { recentActivityPosterWidth } = useLayout();
  const posterWidth = recentActivityPosterWidth;
  const posterHeight = Math.round(posterWidth * 1.5);

  return (
    <View style={styles.section}>
      <SectionDivider prefix="RECENT" label="ACTIVITY" />

      <View style={styles.row}>
        {Array.from({ length: MAX_ITEMS }).map((_, idx) => {
          const item = slots[idx];
          if (!item) {
            return (
              <View
                key={`empty-${idx}`}
                style={[styles.posterEmpty, { width: posterWidth, height: posterHeight + 16 }]}
              />
            );
          }
          const uri = posterUrl(item.poster_path, 'original');
          return (
            <Pressable
              key={item.id}
              onPress={() => onPressItem?.(item)}
              style={[styles.card, { width: posterWidth }]}
            >
              <View style={[styles.poster, { width: posterWidth, height: posterHeight }]}>
                {uri ? (
                  <Image source={{ uri }} style={styles.posterImage} />
                ) : (
                  <View style={[styles.posterImage, styles.posterFallback]}>
                    <Text style={styles.posterFallbackText} numberOfLines={2}>
                      {item.title}
                    </Text>
                  </View>
                )}
              </View>
              <View style={styles.ratingRow}>
                <RatingDisplay
                  value={item.rating_value}
                  mediaType={item.media_type}
                  size={10}
                  gap={1}
                />
                {item.review_id != null ? (
                  <Ionicons
                    name="reader-outline"
                    size={11}
                    color={Colors.white}
                    style={styles.metaIcon}
                  />
                ) : null}
                {item.is_rewatch ? (
                  <Ionicons
                    name="refresh"
                    size={11}
                    color={Colors.accentBlue}
                    style={styles.metaIcon}
                  />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    width: '100%',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    paddingHorizontal: SCREEN_PADDING_H,
    marginTop: 8,
    justifyContent: 'space-between',
  },
  card: {},
  poster: {
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Colors.cardBackground,
  },
  posterImage: {
    width: '100%',
    height: '100%',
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
  posterEmpty: {
    // size set inline
  },
  ratingRow: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaIcon: {
    marginLeft: 2,
  },
});
