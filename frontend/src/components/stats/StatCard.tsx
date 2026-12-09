import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Colors, FontFamily } from '@/src/lib/colors';
import { backdropUrl } from '@/src/lib/tmdb';

interface TagStyle {
  text: string;
  bg: string;
  color: string;
}

interface Props {
  label: string;
  value: string;
  backdropPath: string;
  height?: number;
  adornment?: React.ReactNode;
  compact?: boolean;
  tag?: TagStyle;
  footer?: string;
}

export default function StatCard({
  label,
  value,
  backdropPath,
  height = 100,
  adornment,
  compact = false,
  tag,
  footer,
}: Props): React.JSX.Element {
  const uri = backdropUrl(backdropPath, 'w780') ?? undefined;

  return (
    <View style={[styles.card, { height }]}>
      <Image
        source={uri ? { uri } : undefined}
        style={[StyleSheet.absoluteFill, styles.image]}
      />
      <View style={styles.overlay} />

      <View style={styles.content}>
        <Text style={[styles.label]} numberOfLines={1}>
          {label}
        </Text>

        <View style={styles.valueRow}>
          <Text style={[styles.value, compact && styles.valueCompact]} numberOfLines={1}>
            {value}
          </Text>
          {adornment}
        </View>

        {tag ? (
          <View style={[styles.tag, { backgroundColor: tag.bg }]}>
            <Text style={[styles.tagText, { color: tag.color }]} numberOfLines={1}>
              {tag.text}
            </Text>
          </View>
        ) : footer ? (
          <Text style={styles.footer}>{footer}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: Colors.cardBackground,
  },
  image: {
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: -4,
  },
  label: {
    fontFamily: FontFamily.medium,
    fontSize: 11.5,
    color: Colors.white,
    letterSpacing: -1,
    textAlign: 'center',
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontFamily: FontFamily.extraBold,
    fontSize: 30,
    color: Colors.white,
    letterSpacing: -1,
  },
  valueCompact: {
    fontSize: 24,
  },
  tag: {
    height: 14,
    paddingHorizontal: 8,
    borderRadius: 100,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagText: {
    fontFamily: FontFamily.bold,
    fontSize: 8,
    letterSpacing: -0.2,
  },
  footer: {
    fontFamily: FontFamily.medium,
    fontSize: 10.5,
    color: '#ffffff',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
});
