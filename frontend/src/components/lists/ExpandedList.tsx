import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
  type ViewToken,
} from 'react-native';

import { ExpandedItem } from '@/src/components/lists/ExpandedItem';
import { shouldFetchTrailer } from '@/src/hooks/use-title-trailer';
import type { NormalizedListItem } from '@/src/types/lists.types';

const SCREEN_PADDING = 20;
const ITEM_GAP = 28;

interface ExpandedListProps {
  items: NormalizedListItem[];
  isRanked: boolean;
  onItemPress: (item: NormalizedListItem) => void;
  ListHeaderComponent?: React.ReactElement | null;
  contentContainerStyle?: StyleProp<ViewStyle>;
  obstructedTop: number;
}

export function ExpandedList({
  items,
  isRanked,
  onItemPress,
  ListHeaderComponent,
  contentContainerStyle,
  obstructedTop,
}: ExpandedListProps): React.JSX.Element {
  const { width } = useWindowDimensions();
  const itemWidth = width - SCREEN_PADDING * 2;

  const [isMuted, setIsMuted] = useState(true);
  const [activeItemId, setActiveItemId] = useState<number | null>(null);

  useEffect(() => {
    if (activeItemId == null && items.length > 0) {
      setActiveItemId(items[0].itemId);
    }
  }, [items, activeItemId]);

  const toggleMute = useCallback(() => setIsMuted((m) => !m), []);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const first = viewableItems.find((v) => v.isViewable);
      if (first?.item) {
        setActiveItemId((first.item as NormalizedListItem).itemId);
      }
    },
  ).current;

  const activeIndex = items.findIndex((item) => item.itemId === activeItemId);

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.itemId.toString()}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={ListHeaderComponent}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      ItemSeparatorComponent={() => <View style={{ height: ITEM_GAP }} />}
      viewabilityConfig={viewabilityConfig}
      onViewableItemsChanged={onViewableItemsChanged}
      renderItem={({ item, index }) => (
        <ExpandedItem
          item={item}
          width={itemWidth}
          active={item.itemId === activeItemId}
          trailerEnabled={shouldFetchTrailer(index, activeIndex)}
          isMuted={isMuted}
          onMuteToggle={toggleMute}
          onPress={() => onItemPress(item)}
          isRanked={isRanked}
          obstructedTop={obstructedTop}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: SCREEN_PADDING,
  },
});
