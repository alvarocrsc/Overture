import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors } from '@/src/lib/colors';
import { GAP, SCREEN_PADDING, usePosterCellSize } from './poster-grid-layout';

interface PosterSkeletonCellProps {
  width: number;
  posterHeight: number;
  cellHeight: number;
}

export const PosterSkeletonCell = React.memo(function PosterSkeletonCell({
  width,
  posterHeight,
  cellHeight,
}: PosterSkeletonCellProps): React.JSX.Element {
  return (
    <View style={{ width, height: cellHeight }}>
      <View style={[styles.poster, { width, height: posterHeight }]} />
      <View style={styles.ratingArea}>
        <View style={styles.ratingLine} />
      </View>
    </View>
  );
});

interface LoggedPostersSkeletonProps {
  count: number;
  inline?: boolean;
}

export function LoggedPostersSkeleton({
  count,
  inline = false,
}: LoggedPostersSkeletonProps): React.JSX.Element {
  const { width, posterHeight, cellHeight } = usePosterCellSize();

  return (
    <View
      style={[styles.grid, inline ? null : { paddingHorizontal: SCREEN_PADDING }]}
    >
      {Array.from({ length: count }, (_, i) => (
        <PosterSkeletonCell
          key={i}
          width={width}
          posterHeight={posterHeight}
          cellHeight={cellHeight}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  poster: {
    borderRadius: 5,
    backgroundColor: Colors.skeleton,
  },
  ratingArea: {
    flex: 1,
    justifyContent: 'center',
  },
  ratingLine: {
    height: 8,
    width: '70%',
    borderRadius: 4,
    backgroundColor: Colors.skeleton,
  },
});
