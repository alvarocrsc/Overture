import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import {
  buildBackgroundPlayerHtml,
  YOUTUBE_EMBED_BASE_URL,
  YOUTUBE_EMBED_USER_AGENT,
} from '@/src/lib/youtube-embed';

interface Props {
  videoId: string;
  width: number;
  height: number;
  muted: boolean;
  onReady?: () => void;
}

function YoutubeBackgroundPlayer({
  videoId,
  width,
  height,
  muted,
  onReady,
}: Props): React.JSX.Element {
  const webViewRef = useRef<WebView>(null);
  const [ready, setReady] = useState(false);

  const html = useMemo(
    () => buildBackgroundPlayerHtml(videoId, width, height),
    [videoId, width, height],
  );

  useEffect(() => {
    if (!webViewRef.current || !ready) return;
    const cmd = muted ? 'mute' : 'unMute';
    webViewRef.current.injectJavaScript(`
      (function() {
        try { if (window.__player && window.__player.${cmd}) window.__player.${cmd}(); } catch (e) {}
        true;
      })();
    `);
  }, [muted, ready]);

  const onMessage = (event: WebViewMessageEvent) => {
    if (readMessageType(event.nativeEvent.data) === 'ready' && !ready) {
      setReady(true);
      onReady?.();
    }
  };

  return (
    <View style={[styles.container, { width, height }]} pointerEvents="none">
      <WebView
        ref={webViewRef}
        source={{ html, baseUrl: YOUTUBE_EMBED_BASE_URL }}
        style={[styles.webview, { width, height }]}
        originWhitelist={['*']}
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
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  webview: {
    backgroundColor: 'transparent',
  },
});

export default YoutubeBackgroundPlayer;
