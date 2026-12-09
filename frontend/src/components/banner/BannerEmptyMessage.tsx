import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { Colors, FontFamily, FontSize, LetterSpacing } from '@/src/lib/colors';

const MESSAGE_TOP_SPACE = 32;
const MESSAGE_SIDE_SPACE = 24;

interface BannerEmptyMessageProps {
  children: string;
}

export default function BannerEmptyMessage({ children }: BannerEmptyMessageProps): React.JSX.Element {
  return <Text style={styles.message}>{children}</Text>;
}

const styles = StyleSheet.create({
  message: {
    marginTop: MESSAGE_TOP_SPACE,
    paddingHorizontal: MESSAGE_SIDE_SPACE,
    fontFamily: FontFamily.light,
    fontSize: FontSize.subtitle,
    color: Colors.textMuted,
    letterSpacing: LetterSpacing.tight,
    textAlign: 'center',
    includeFontPadding: false,
  },
});
