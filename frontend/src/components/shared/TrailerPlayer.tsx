import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';

import { Colors, FontFamily, LetterSpacing, Radius } from '@/src/lib/colors';
import { useTitleTrailer } from '@/src/hooks/use-title-trailer';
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
      <View style={styles.trailerContainer}>
        <WebView
          // A direct `{ uri }` embed sends no Referer, which YouTube rejects with
          // "Error 153"; a local document with an https baseUrl supplies one.
          source={{ html: buildTrailerHtml(trailerKey), baseUrl: EMBED_BASE_URL }}
          style={styles.trailerWebview}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          userAgent={EMBED_USER_AGENT}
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

const EMBED_BASE_URL = 'https://www.example.com';

const EMBED_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

function buildTrailerHtml(videoId: string): string {
  const params =
    'playsinline=1&controls=1&modestbranding=1&rel=0&fs=1&iv_load_policy=3';
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params}`;

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no" />
    <style>
      html, body { margin: 0; padding: 0; height: 100%; background: #000; overflow: hidden; }
      iframe { display: block; width: 100%; height: 100%; border: 0; }
    </style>
  </head>
  <body>
    <iframe
      src="${src}"
      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      allowfullscreen
    ></iframe>
  </body>
</html>`;
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  trailerContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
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
