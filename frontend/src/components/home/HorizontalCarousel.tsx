import React from 'react';
import type { ViewStyle } from 'react-native';
import { ScrollView, StyleSheet } from 'react-native';
import { Spacing } from '@/src/lib/colors';

interface Props {
  children: React.ReactNode;
  contentStyle?: ViewStyle;
}

export default function HorizontalCarousel({ children, contentStyle }: Props): React.JSX.Element {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.content, contentStyle]}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingLeft: Spacing.screenH,
    paddingRight: Spacing.screenH / 2,
  },
});
