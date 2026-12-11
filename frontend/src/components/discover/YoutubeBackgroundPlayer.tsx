import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  buildBackgroundPlayerHtml,
  playerCommandScript,
  YOUTUBE_EMBED_BASE_URL,
  YOUTUBE_EMBED_NAVIGATION,
  YOUTUBE_EMBED_USER_AGENT,
  type PlayerPlayback,
} from '@/src/lib/youtube-embed';

interface Props {
  videoId: string;
  width: number;
  height: number;
  muted: boolean;
  playback: PlayerPlayback;
  onReady?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  onEnded?: () => void;
}

function YoutubeBackgroundPlayer({
  videoId,
  width,
  height,
  muted,
  playback,
  onReady,
  onPlayingChange,
  onEnded,
}: Props): React.JSX.Element {
  const webViewRef = useRef<WebView>(null);
  const [ready, setReady] = useState(false);

  const html = useMemo(
    () => buildBackgroundPlayerHtml(videoId, width, height),
    [videoId, width, height],
  );

  useEffect(() => {
    if (!webViewRef.current || !ready) return;
    webViewRef.current.injectJavaScript(playerCommandScript(videoId, muted, playback));
  }, [videoId, muted, playback, ready]);

  const onMessage = (event: WebViewMessageEvent) => {
    const type = readMessageType(event.nativeEvent.data);
    if (type === 'ready' && !ready) {
      setReady(true);
      onReady?.();
    } else if (type === 'playing') {
      onPlayingChange?.(true);
    } else if (type === 'not-playing') {
      onPlayingChange?.(false);
    } else if (type === 'ended') {
      onEnded?.();
    }
  };

  return (
    <View style={[styles.container, { width, height }]} pointerEvents="none">
      <WebView
        {...YOUTUBE_EMBED_NAVIGATION}
        ref={webViewRef}
        source={{ html, baseUrl: YOUTUBE_EMBED_BASE_URL }}
        style={[styles.webview, { width, height }]}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        androidLayerType="hardware"
        userAgent={YOUTUBE_EMBED_USER_AGENT}
        onMessage={onMessage}
      />
    </View>
  );
}

function readMessageType(raw: string): string | null {
  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch (err) {
    if (err instanceof SyntaxError) return null;
    throw err;
  }
  if (
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    typeof message.type === 'string'
  ) {
    return message.type;
  }
  return null;
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  webview: {
    backgroundColor: 'transparent',
  },
});

export default YoutubeBackgroundPlayer;
