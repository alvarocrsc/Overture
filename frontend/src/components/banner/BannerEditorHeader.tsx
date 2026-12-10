import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import BannerSavePill from '@/src/components/banner/BannerSavePill';
import {
  HEADER_BUTTON_SIZE,
  HEADER_LEFT_INSET,
  HEADER_RIGHT_INSET,
  HEADER_SUBTITLE_CENTER,
  HEADER_TITLE_CENTER,
  HEADER_TOP_OFFSET,
  SAVE_PILL_WIDTH,
} from '@/src/components/banner/banner-layout';
import ChevronBackIcon from '@/src/components/icons/ChevronBackIcon';
import GlassIconButton from '@/src/components/shared/GlassIconButton';
import { Colors, FontFamily, FontSize, LetterSpacing } from '@/src/lib/colors';

const TITLE_LINE_HEIGHT = 28;
const SUBTITLE_LINE_HEIGHT = 14;
const TEXT_SIDE_INSET = SAVE_PILL_WIDTH + HEADER_RIGHT_INSET;

interface BannerEditorHeaderProps {
  isDirty: boolean;
  isSaving: boolean;
  onBack: () => void;
  onSave: () => void;
}

export default function BannerEditorHeader({
  isDirty,
  isSaving,
  onBack,
  onSave,
}: BannerEditorHeaderProps): React.JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.row, { marginTop: insets.top + HEADER_TOP_OFFSET }]}>
      <View pointerEvents="none" style={styles.titles}>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          Profile banner
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          Pick the backdrop shown behind your profile.
        </Text>
      </View>
      <GlassIconButton size={HEADER_BUTTON_SIZE} onPress={onBack} accessibilityLabel="Go back">
        <ChevronBackIcon size={HEADER_BUTTON_SIZE} />
      </GlassIconButton>
      <BannerSavePill visible={isDirty || isSaving} saving={isSaving} onPress={onSave} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: HEADER_BUTTON_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: HEADER_LEFT_INSET,
    paddingRight: HEADER_RIGHT_INSET,
  },
  titles: {
    position: 'absolute',
    top: 0,
    left: TEXT_SIDE_INSET,
    right: TEXT_SIDE_INSET,
  },
  title: {
    position: 'absolute',
    top: HEADER_TITLE_CENTER - TITLE_LINE_HEIGHT / 2,
    left: 0,
    right: 0,
    lineHeight: TITLE_LINE_HEIGHT,
    textAlign: 'center',
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.screenTitle,
    color: Colors.white,
    letterSpacing: LetterSpacing.tight,
    includeFontPadding: false,
  },
  subtitle: {
    position: 'absolute',
    top: HEADER_SUBTITLE_CENTER - SUBTITLE_LINE_HEIGHT / 2,
    left: 0,
    right: 0,
    lineHeight: SUBTITLE_LINE_HEIGHT,
    textAlign: 'center',
    fontFamily: FontFamily.regular,
    fontSize: FontSize.tiny,
    color: Colors.textMuted,
    letterSpacing: LetterSpacing.tight,
    includeFontPadding: false,
  },
});
