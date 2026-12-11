import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';

import { Colors, FontFamily, LetterSpacing, Radius } from '@/src/lib/colors';
import { SCREEN_PADDING_H, useLayout } from '@/src/lib/layout';
import { useTitleTrailer } from '@/src/hooks/use-title-trailer';
import { embeddedPlayerHeight } from '@/src/utils/embedded-player-size.utils';
import {
  buildTrailerPlayerHtml,
  YOUTUBE_EMBED_BASE_URL,
  YOUTUBE_EMBED_NAVIGATION,
  YOUTUBE_EMBED_USER_AGENT,
} from '@/src/lib/youtube-embed';
import type { MediaType } from '@/src/types/lists.types';

interface TrailerPlayerProps {
  mediaType: MediaType;
  tmdbId: number;
}

export default function TrailerPlayer({
  mediaType,
  tmdbId,
}: TrailerPlayerProps): React.JSX.Element {
  const { data: trailerKey, isLoading } = useTitleTrailer(mediaType, tmdbId);
  const { contentWidth } = useLayout();

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.white} />
      </View>
    );
  }

  if (!trailerKey) {
    return (
      <View style={styles.center}>
        <Ionicons name="film-outline" size={32} color={Colors.textMuted} />
        <Text style={styles.emptyLabel}>No trailer available</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.trailerContainer, { height: embeddedPlayerHeight(contentWidth) }]}>
        <WebView
          {...YOUTUBE_EMBED_NAVIGATION}
          source={{ html: buildTrailerPlayerHtml(trailerKey), baseUrl: YOUTUBE_EMBED_BASE_URL }}
          style={styles.trailerWebview}
          javaScriptEnabled
          domStorageEnabled
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          userAgent={YOUTUBE_EMBED_USER_AGENT}
          startInLoadingState
          renderLoading={() => (
            <View style={styles.webviewLoading}>
              <ActivityIndicator color={Colors.white} />
            </View>
          )}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SCREEN_PADDING_H,
    paddingTop: 20,
  },
  trailerContainer: {
    width: '100%',
    borderRadius: Radius.button,
    overflow: 'hidden',
    backgroundColor: Colors.cardBackground,
  },
  trailerWebview: {
    flex: 1,
    backgroundColor: '#000',
  },
  webviewLoading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.cardBackground,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 12,
  },
  emptyLabel: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: Colors.textMuted,
    letterSpacing: LetterSpacing.tight,
  },
});
