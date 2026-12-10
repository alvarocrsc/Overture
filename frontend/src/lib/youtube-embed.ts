import Constants from 'expo-constants';
import { Platform } from 'react-native';

interface AutoplayPlayerVars {
  controls: 0;
  playsinline: 1;
  rel: 0;
  iv_load_policy: 3;
  fs: 0;
  disablekb: 1;
}

interface TrailerPlayerVars {
  controls: 1;
  playsinline: 1;
  rel: 0;
  iv_load_policy: 3;
  fs: 1;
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
  controls: 1,
  playsinline: 1,
  rel: 0,
  iv_load_policy: 3,
  fs: 1,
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
        background: #000;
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

      var notifiedReady = false;
      var bufferTimer = null;

      function checkBuffer() {
        try {
          if (!window.__player || !window.__player.getVideoLoadedFraction) return;
          var fraction = window.__player.getVideoLoadedFraction() || 0;
          var duration = (window.__player.getDuration && window.__player.getDuration()) || 0;
          var bufferedSeconds = fraction * duration;
          var enoughFraction = fraction >= 0.25;
          var enoughSeconds = bufferedSeconds >= 10;
          if ((enoughFraction || enoughSeconds) && !notifiedReady) {
            notifiedReady = true;
            if (bufferTimer) { clearInterval(bufferTimer); bufferTimer = null; }
            post({ type: 'ready' });
          }
        } catch (e) {}
      }

      window.onYouTubeIframeAPIReady = function () {
        window.__player = new YT.Player('player', {
          host: 'https://www.youtube-nocookie.com',
          videoId: ${JSON.stringify(videoId)},
          playerVars: ${JSON.stringify(AUTOPLAY_PLAYER_VARS)},
          events: {
            onReady: function (e) {
              try { e.target.mute(); } catch (err) {}
              try { e.target.playVideo(); } catch (err) {}
              bufferTimer = setInterval(checkBuffer, 250);
              setTimeout(function () {
                if (!notifiedReady) {
                  notifiedReady = true;
                  if (bufferTimer) { clearInterval(bufferTimer); bufferTimer = null; }
                  post({ type: 'ready' });
                }
              }, 4000);
            },
            onStateChange: function (e) {
              if (e.data === 0) {
                try { e.target.seekTo(0); e.target.playVideo(); } catch (err) {}
              }
            }
          }
        });
      };
    </script>
  </body>
</html>`;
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
