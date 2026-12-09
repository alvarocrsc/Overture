import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Colors, FontFamily } from '@/src/lib/colors';
import { posterUrl } from '@/src/lib/tmdb';
import { FullStarIcon } from '@/src/components/icons/FullStarIcon';
import { UserAvatar } from '@/src/components/shared/UserAvatar';
import { useRatingFormat } from '@/src/hooks/use-rating-format';
import {
  formatRating,
  formatRatingDelta,
} from '@/src/utils/rating-format.utils';
import type { MediaType } from '@/src/types/lists.types';

interface Props {
  posterPath: string | null;
  title: string;
  negativePercent: number;
  positivePercent: number;
  worstRating: number;
  mediaType: MediaType;
  bestRating: number;
  worstAvatarUrl: string | null;
  bestAvatarUrl: string | null;
  worstUsername: string;
  bestUsername: string;
  friendCount: number;
  ratingSpread: number;
  onSeeDebate?: () => void;
}

const CARD_HEIGHT = 169;
const POSTER_WIDTH = 114;
const BAR_WIDTH = 110;
const AVATAR_SIZE = 18;

export default function DividesCard({
  posterPath,
  title,
  negativePercent,
  positivePercent,
  worstRating,
  mediaType,
  bestRating,
  worstAvatarUrl,
  bestAvatarUrl,
  worstUsername,
  bestUsername,
  friendCount,
  ratingSpread,
  onSeeDebate,
}: Props): React.JSX.Element {
  const ratingFormat = useRatingFormat(mediaType);
  const uri = posterUrl(posterPath, 'w500');
  const badWidth = Math.round(BAR_WIDTH * negativePercent);
  const goodWidth = Math.round(BAR_WIDTH * positivePercent);

  return (
    <View style={styles.card}>
      <View style={styles.posterSection}>
        <Image
          source={uri ? { uri } : undefined}
          style={styles.poster}
          contentFit="cover"
          placeholder="#222"
          transition={0}
          recyclingKey={posterPath ?? title}
          cachePolicy="memory-disk"
        />
      </View>

      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>

        <View style={styles.barTrack}>
          <View style={[styles.barBad, { width: badWidth }]} />
          <View style={[styles.barGood, { width: goodWidth }]} />
        </View>

        <View style={styles.ratersRow}>
          <View style={styles.raterGroup}>
            <UserAvatar avatarUrl={worstAvatarUrl} username={worstUsername} size={AVATAR_SIZE} />
            <FullStarIcon size={12} color={Colors.dividesBad} />
            <Text style={styles.ratingBad}>
              {formatRating(worstRating, ratingFormat)}
            </Text>
          </View>

          <View style={styles.raterGroup}>
            <FullStarIcon size={12} color={Colors.dividesGood} />
            <Text style={styles.ratingGood}>
              {formatRating(bestRating, ratingFormat)}
            </Text>
            <UserAvatar avatarUrl={bestAvatarUrl} username={bestUsername} size={AVATAR_SIZE} />
          </View>
        </View>

        <View style={styles.statRow}>
          <Text style={styles.statNormal}>{friendCount} friends · </Text>
          <FullStarIcon size={11} color={Colors.accentBlue} />
          <Text style={styles.statAccent}> {formatRatingDelta(ratingSpread, ratingFormat)} apart</Text>
        </View>

        <Pressable style={styles.debateButton} onPress={onSeeDebate}>
          <Text style={styles.debateText}>See the debate</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: CARD_HEIGHT,
    backgroundColor: Colors.cardBackground,
    borderRadius: 10,
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  posterSection: {
    width: POSTER_WIDTH,
    height: CARD_HEIGHT,
  },
  poster: {
    width: POSTER_WIDTH,
    height: CARD_HEIGHT,
  },
  content: {
    position: 'absolute',
    top: 0,
    left: POSTER_WIDTH,
    width: 250 - POSTER_WIDTH,
    height: CARD_HEIGHT,
    paddingLeft: 11,
    paddingRight: 8,
    paddingTop: 14,
    paddingBottom: 10,
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: FontFamily.black,
    fontSize: 13,
    color: Colors.white,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  barTrack: {
    flexDirection: 'row',
    height: 4,
    backgroundColor: 'rgba(60,60,60,0.8)',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 8,
  },
  barBad: {
    height: 4,
    backgroundColor: Colors.dividesBad,
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
  },
  barGood: {
    height: 4,
    backgroundColor: Colors.dividesGood,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    marginLeft: 'auto',
  },
  ratersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  raterGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingBad: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: Colors.dividesBad,
  },
  ratingGood: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: Colors.dividesGood,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 8,
  },
  statNormal: {
    fontFamily: FontFamily.regular,
    fontSize: 10,
    color: Colors.textMuted,
  },
  statAccent: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    color: Colors.accentBlue,
  },
  debateButton: {
    borderRadius: 25,
    borderWidth: 0.3,
    borderColor: '#a8a8a8',
    paddingVertical: 5,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  debateText: {
    fontFamily: FontFamily.light,
    fontSize: 10,
    color: Colors.white,
  },
});
