import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '@/src/lib/colors';
import type { FilterType } from './FilterPills';

function MediaSkeleton() {
  return (
    <View style={styles.mediaRow}>
      <View style={styles.poster} />
      <View style={styles.textStack}>
        <View style={[styles.line, styles.titleLine]} />
        <View style={[styles.line, styles.metaLine]} />
        <View style={[styles.line, styles.subLine]} />
      </View>
    </View>
  );
}

function PersonSkeleton() {
  return (
    <View style={styles.personRow}>
      <View style={styles.avatar} />
      <View style={styles.textStack}>
        <View style={[styles.line, styles.titleLine]} />
        <View style={[styles.line, styles.metaLine]} />
      </View>
    </View>
  );
}

function ListSkeleton() {
  return (
    <View style={styles.listRow}>
      <View style={styles.collage} />
      <View style={styles.textStack}>
        <View style={[styles.line, styles.titleLine]} />
        <View style={[styles.line, styles.metaLine]} />
        <View style={[styles.line, styles.subLine]} />
      </View>
    </View>
  );
}

interface Props {
  filter: FilterType;
  count?: number;
}

export default function SearchSkeleton({ filter, count = 5 }: Props): React.JSX.Element {
  const Variant =
    filter === 'cast' || filter === 'members'
      ? PersonSkeleton
      : filter === 'lists'
        ? ListSkeleton
        : MediaSkeleton;

  return (
    <View style={styles.list}>
      {Array.from({ length: count }, (_, i) => (
        <Variant key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 14,
  },
  mediaRow: {
    height: 75,
    flexDirection: 'row',
    alignItems: 'center',
  },
  personRow: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
  },
  listRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
  },
  poster: {
    width: 50,
    height: 75,
    borderRadius: 3,
    backgroundColor: Colors.skeleton,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 100,
    backgroundColor: Colors.skeleton,
  },
  collage: {
    width: 50,
    height: 42,
    borderRadius: 3,
    backgroundColor: Colors.skeleton,
  },
  textStack: {
    flex: 1,
    paddingLeft: 12,
    justifyContent: 'center',
  },
  line: {
    height: 10,
    borderRadius: 4,
    backgroundColor: Colors.skeleton,
  },
  titleLine: {
    width: '70%',
  },
  metaLine: {
    width: '45%',
    marginTop: 8,
    height: 8,
  },
  subLine: {
    width: '35%',
    marginTop: 6,
    height: 8,
  },
});
