import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';

import { Colors, FontFamily, LetterSpacing } from '@/src/lib/colors';
import { backdropUrl } from '@/src/lib/tmdb';
import type { ListSummary } from '@/src/types/lists.types';

const ROW_HEIGHT = 42;
const THUMB_W = 50;
const THUMB_TEXT_GAP = 12;
const THUMB_RADIUS = 3;

interface UserListRowProps {
  list: ListSummary;
  onPress: () => void;
}

export function UserListRow({ list, onPress }: UserListRowProps): React.JSX.Element {
  const thumbUri = list.icon_url
    ? list.icon_url
    : backdropUrl(list.cover_backdrop_path, 'w300');

  const countLabel =
    list.items_count === 0
      ? '0 TITLES'
      : `${list.items_count} ${list.items_count === 1 ? 'TITLE' : 'TITLES'}`;

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
    >
      <View style={styles.thumb}>
        {thumbUri ? (
          <Image
            source={{ uri: thumbUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={0}
          />
        ) : (
          <View style={styles.thumbFallback} />
        )}
      </View>

      <View style={styles.textCol}>
        <Text style={styles.title} numberOfLines={1}>
          {list.title}
        </Text>

        <Text style={styles.meta} numberOfLines={1}>
          <Text style={styles.metaCount}>{countLabel}</Text>
          <Text style={styles.metaDot}> · </Text>
          <Text style={styles.metaLabel}>LIST BY</Text>
        </Text>

        <Text style={styles.owner} numberOfLines={1}>
          {list.owner_username}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 4,
  },
  pressed: {
    opacity: 0.7,
  },
  thumb: {
    width: THUMB_W,
    height: ROW_HEIGHT,
    borderRadius: THUMB_RADIUS,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
    flexShrink: 0,
  },
  thumbFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#2a2a2a',
  },
  textCol: {
    flex: 1,
    marginLeft: THUMB_TEXT_GAP,
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: 17,
    color: Colors.white,
    letterSpacing: LetterSpacing.tight,
    lineHeight: 17,
  },
  meta: {
    fontSize: 10.5,
    letterSpacing: LetterSpacing.tight,
    lineHeight: 12,
  },
  metaCount: {
    fontFamily: FontFamily.semiBold,
    color: Colors.accentBlue,
  },
  metaDot: {
    fontFamily: FontFamily.regular,
    color: Colors.white,
  },
  metaLabel: {
    fontFamily: FontFamily.semiBold,
    color: Colors.white,
  },
  owner: {
    fontFamily: FontFamily.light,
    fontSize: 10.5,
    color: Colors.white,
    lineHeight: 12,
  },
});
