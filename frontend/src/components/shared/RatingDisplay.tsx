import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import StarRating from '@/src/components/home/StarRating';
import { useRatingFormat } from '@/src/hooks/use-rating-format';
import { Colors, FontFamily, LetterSpacing } from '@/src/lib/colors';
import { formatRating, toStarValue } from '@/src/utils/rating-format.utils';
import type { MediaType } from '@/src/types/lists.types';

interface RatingDisplayProps {
  value: number | null;
  mediaType: MediaType;
  size?: number;
  color?: string;
  gap?: number;
}

export default function RatingDisplay({
  value,
  mediaType,
  size = 14,
  color = Colors.accentBlue,
  gap,
}: RatingDisplayProps): React.JSX.Element | null {
  const format = useRatingFormat(mediaType);

  if (value === null) return null;

  if (format === 'numeric') {
    return (
      <View style={styles.numericWrap}>
        <Text style={[styles.numeric, { fontSize: size, color }]}>
          {formatRating(value, 'numeric')}
        </Text>
      </View>
    );
  }

  return (
    <StarRating
      rating={toStarValue(value) ?? 0}
      size={size}
      color={color}
      {...(gap !== undefined ? { gap } : {})}
    />
  );
}

const styles = StyleSheet.create({
  numericWrap: {
    justifyContent: 'center',
  },
  numeric: {
    fontFamily: FontFamily.semiBold,
    letterSpacing: LetterSpacing.tight,
  },
});
