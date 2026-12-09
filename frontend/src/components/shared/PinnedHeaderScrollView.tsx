import React, { useState } from 'react';
import { StyleSheet, View, type ScrollViewProps } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { Colors } from '@/src/lib/colors';

interface PinnedHeaderScrollViewProps extends Omit<ScrollViewProps, 'onScroll'> {
  header: React.ReactNode;
  children: React.ReactNode;
}

export default function PinnedHeaderScrollView({
  header,
  children,
  style,
  contentContainerStyle,
  ...scrollViewProps
}: PinnedHeaderScrollViewProps): React.JSX.Element {
  const scrollY = useSharedValue(0);
  const [headerHeight, setHeaderHeight] = useState<number | null>(null);

  const handleScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(scrollY.value, 0) }],
  }));

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        {...scrollViewProps}
        style={[styles.scroll, style]}
        contentContainerStyle={[
          contentContainerStyle,
          { paddingTop: headerHeight ?? 0 },
          headerHeight == null && styles.hiddenUntilMeasured,
        ]}
        onScroll={handleScroll}
      >
        {children}
      </Animated.ScrollView>

      <Animated.View
        style={[styles.header, headerStyle]}
        onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
      >
        {header}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  hiddenUntilMeasured: {
    opacity: 0,
  },
  scroll: {
    flex: 1,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.background,
  },
});
