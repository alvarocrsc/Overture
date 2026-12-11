import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import type { WebViewProps } from 'react-native-webview';

interface AutoplayPlayerVars {
  controls: 0;
  playsinline: 1;
  rel: 0;
  iv_load_policy: 3;
  fs: 0;
  disablekb: 1;
}

interface TrailerPlayerVars {
  controls: 0;
  playsinline: 0;
  rel: 0;
  iv_load_policy: 3;
  fs: 0;
  disablekb: 1;
}

const AUTOPLAY_PLAYER_VARS = {
  controls: 0,
  playsinline: 1,
  rel: 0,
  iv_load_policy: 3,
  fs: 0,
  disablekb: 1,
} satisfies AutoplayPlayerVars;

const TRAILER_PLAYER_VARS = {
  controls: 0,
  playsinline: 0,
  rel: 0,
  iv_load_policy: 3,
  fs: 0,
  disablekb: 1,
} satisfies TrailerPlayerVars;

function readAppId(): string {
  const config = Constants.expoConfig;
  const appId =
    Platform.OS === 'android' ? config?.android?.package : config?.ios?.bundleIdentifier;
  if (!appId) {
    throw new Error(
      'YouTube embeds identify the app by its ID: set ios.bundleIdentifier and android.package in app.json.',
    );
  }
  return appId;
}

// A WebView sends a Referer only for an https baseUrl, YouTube rejects embeds without one (Error 153),
// and its Required Minimum Functionality asks WebView apps to use their app ID as that host.
export const YOUTUBE_EMBED_BASE_URL = `https://${readAppId()}`;

export const YOUTUBE_EMBED_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

type NavigationProps = Required<
  Pick<WebViewProps, 'originWhitelist' | 'onShouldStartLoadWithRequest' | 'onOpenWindow'>
>;
type NavigationRequest = Pick<
  Parameters<NavigationProps['onShouldStartLoadWithRequest']>[0],
  'url' | 'isTopFrame' | 'navigationType'
>;
type OpenWindowEvent = Pick<Parameters<NavigationProps['onOpenWindow']>[0], 'nativeEvent'>;

export type YoutubeNavigation = 'load' | 'open-outside' | 'block';

// Android reports every navigation as top-frame (react-native-webview's TopShouldStartLoadWithRequestEvent),
// so the player's own frames are recognised by URL, and a subframe leaves the app only when tapped.
const PLAYER_FRAME_URL = /^(https:\/\/www\.youtube-nocookie\.com\/embed\/|about:(blank|srcdoc)$)/;
const WEB_URL = /^https?:\/\//;

function isEmbedPageUrl(url: string): boolean {
  return url === YOUTUBE_EMBED_BASE_URL || url === `${YOUTUBE_EMBED_BASE_URL}/`;
}

export function youtubeNavigation({ url, isTopFrame, navigationType }: NavigationRequest): YoutubeNavigation {
  if (isEmbedPageUrl(url) || PLAYER_FRAME_URL.test(url)) return 'load';
  if (!WEB_URL.test(url)) return 'block';
  if (!isTopFrame && navigationType !== 'click') return 'block';
  return 'open-outside';
}

function openOutsideApp(url: string): void {
  if (WEB_URL.test(url)) void Linking.openURL(url);
}

export const YOUTUBE_EMBED_NAVIGATION = {
  originWhitelist: ['*'],
  onShouldStartLoadWithRequest: (request: NavigationRequest): boolean => {
    const navigation = youtubeNavigation(request);
    if (navigation === 'open-outside') openOutsideApp(request.url);
    return navigation === 'load';
  },
  onOpenWindow: ({ nativeEvent }: OpenWindowEvent): void => openOutsideApp(nativeEvent.targetUrl),
} satisfies NavigationProps;

const OVERSCAN = 1.4;

export function buildBackgroundPlayerHtml(videoId: string, width: number, height: number): string {
  const iframeW = Math.round(width * OVERSCAN);
  const iframeH = Math.round(height * OVERSCAN);
  const offsetX = Math.round((iframeW - width) / 2);
  const offsetY = Math.round((iframeH - height) / 2);

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: ${width}px;
        height: ${height}px;
        background: transparent;
        overflow: hidden;
      }
      .stage {
        position: absolute;
        left: -${offsetX}px;
        top: -${offsetY}px;
        width: ${iframeW}px;
        height: ${iframeH}px;
      }
      .stage iframe {
        width: 100%;
        height: 100%;
        border: 0;
        pointer-events: none;
      }
    </style>
  </head>
  <body>
    <div class="stage"><div id="player"></div></div>
    <script>
      var tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);

      function post(msg) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify(msg));
        }
      }

      window.onYouTubeIframeAPIReady = function () {
        window.__player = new YT.Player('player', {
          host: 'https://www.youtube-nocookie.com',
          videoId: ${JSON.stringify(videoId)},
          playerVars: ${JSON.stringify(AUTOPLAY_PLAYER_VARS)},
          events: {
            onReady: function () {
              post({ type: 'ready' });
            },
            onStateChange: function (e) {
              if (e.data === YT.PlayerState.PLAYING) {
                post({ type: 'playing' });
              } else if (e.data === YT.PlayerState.ENDED) {
                post({ type: 'ended' });
              } else {
                post({ type: 'not-playing' });
              }
            }
          }
        });
      };
    </script>
  </body>
</html>`;
}

export type PlayerPlayback = 'cued' | 'playing' | 'paused';

const PLAYBACK_COMMANDS: Record<PlayerPlayback, (videoId: string) => string> = {
  cued: (videoId) =>
    `if (state !== YT.PlayerState.CUED) { player.cueVideoById(${JSON.stringify(videoId)}); }`,
  playing: () => 'if (!started) { player.playVideo(); }',
  paused: () => 'if (started) { player.pauseVideo(); }',
};

export function playerCommandScript(
  videoId: string,
  muted: boolean,
  playback: PlayerPlayback,
): string {
  return `(function () {
  var player = window.__player;
  if (!player || !player.getPlayerState) { return; }
  var state = player.getPlayerState();
  var started = state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING;
  player.${muted ? 'mute' : 'unMute'}();
  ${PLAYBACK_COMMANDS[playback](videoId)}
})();
true;`;
}

function toQueryString(vars: Readonly<Record<string, number>>): string {
  return new URLSearchParams(
    Object.entries(vars).map(([key, value]) => [key, String(value)]),
  ).toString();
}

export function buildTrailerPlayerHtml(videoId: string): string {
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${toQueryString(TRAILER_PLAYER_VARS)}`;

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
