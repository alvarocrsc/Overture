import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import BannerBackdropTile from '@/src/components/banner/BannerBackdropTile';
import BannerEmptyMessage from '@/src/components/banner/BannerEmptyMessage';
import BannerGrid from '@/src/components/banner/BannerGrid';
import { GRID_GAP, PICKER_HEADER_GAP, REMOVE_BUTTON_SIZE, useBannerLayout } from '@/src/components/banner/banner-layout';
import ChevronBackIcon from '@/src/components/icons/ChevronBackIcon';
import GlassIconButton from '@/src/components/shared/GlassIconButton';
import { useTitleBackdrops } from '@/src/hooks/use-backdrop-options';
import { getApiErrorMessage } from '@/src/lib/api';
import { Colors, FontFamily, FontSize, LetterSpacing } from '@/src/lib/colors';
import type { BannerBackdrop, PickedTitle } from '@/src/types/profile.types';

interface BannerBackdropPickerProps {
  title: PickedTitle;
  selectedFilePath: string | null;
  onBack: () => void;
  onSelect: (backdrop: BannerBackdrop) => void;
}

const NO_BACKDROPS: readonly BannerBackdrop[] = [];

function backdropKey(backdrop: BannerBackdrop): string {
  return backdrop.file_path;
}

export default function BannerBackdropPicker({
  title,
  selectedFilePath,
  onBack,
  onSelect,
}: BannerBackdropPickerProps): React.JSX.Element {
  const { tileWidth, tileHeight } = useBannerLayout();
  const backdropsQ = useTitleBackdrops(title.mediaType, title.tmdbId);
  const backdrops = backdropsQ.data ?? NO_BACKDROPS;

  const renderTile = useCallback(
    (backdrop: BannerBackdrop, index: number): React.ReactElement => (
      <BannerBackdropTile
        backdrop={backdrop}
        index={index}
        width={tileWidth}
        height={tileHeight}
        isSelected={backdrop.file_path === selectedFilePath}
        onPress={onSelect}
      />
    ),
    [onSelect, selectedFilePath, tileHeight, tileWidth],
  );

  const emptyContent = backdropsQ.isError ? (
    <BannerEmptyMessage>
      {getApiErrorMessage(backdropsQ.error, 'Could not load the backdrops for this title.')}
    </BannerEmptyMessage>
  ) : (
    <BannerEmptyMessage>No backdrops available for this title.</BannerEmptyMessage>
  );

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <GlassIconButton size={REMOVE_BUTTON_SIZE} onPress={onBack} accessibilityLabel="Back to titles">
          <ChevronBackIcon size={REMOVE_BUTTON_SIZE} />
        </GlassIconButton>
        <Text style={styles.title} numberOfLines={1}>
          {title.title}
        </Text>
      </View>
      <BannerGrid
        items={backdrops}
        keyOf={backdropKey}
        renderTile={renderTile}
        isLoading={backdropsQ.isPending}
        emptyContent={emptyContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: PICKER_HEADER_GAP,
    paddingTop: GRID_GAP,
    paddingHorizontal: GRID_GAP,
  },
  title: {
    flexShrink: 1,
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.small,
    color: Colors.white,
    letterSpacing: LetterSpacing.snug,
    includeFontPadding: false,
  },
});
