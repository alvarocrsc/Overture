import { builtinRules } from 'eslint/use-at-your-own-risk';
import {
  youtubeEmbedSourceRestrictions,
  youtubePlaybackStartRestrictions,
  youtubePlayerParamRestrictions,
  youtubeWebViewNavigationRestrictions,
} from '../shared.mjs';
import { ruleTester } from './rule-tester.mjs';

const noRestrictedSyntax = builtinRules.get('no-restricted-syntax');

ruleTester.run('no-restricted-syntax (youtube embed source)', noRestrictedSyntax, {
  valid: [
    { code: 'const html = buildBackgroundPlayerHtml(videoId, width, height);', options: youtubeEmbedSourceRestrictions },
    { code: "const watch = 'https://www.youtube.com/watch?v=abc';", options: youtubeEmbedSourceRestrictions },
    { code: 'const thumb = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;', options: youtubeEmbedSourceRestrictions },
  ],
  invalid: [
    {
      code: "tag.src = 'https://www.youtube.com/iframe_api';",
      options: youtubeEmbedSourceRestrictions,
      errors: 1,
    },
    {
      code: 'const src = `https://www.youtube-nocookie.com/embed/${id}?controls=0`;',
      options: youtubeEmbedSourceRestrictions,
      errors: 1,
    },
    {
      code: `const html = '<iframe src="https://www.youtube.com/embed/abc"></iframe>';`,
      options: youtubeEmbedSourceRestrictions,
      errors: 1,
    },
  ],
});

ruleTester.run('no-restricted-syntax (youtube player parameters)', noRestrictedSyntax, {
  valid: [
    {
      code: 'const vars = { controls: 0, playsinline: 1, rel: 0, iv_load_policy: 3, fs: 0, disablekb: 1 };',
      options: youtubePlayerParamRestrictions,
    },
    { code: 'player.loop = false;', options: youtubePlayerParamRestrictions },
    { code: 'const query = `${base}?controls=0&rel=0`;', options: youtubePlayerParamRestrictions },
    { code: "const label = 'Autoplay trailers';", options: youtubePlayerParamRestrictions },
    {
      code: 'const vars = { controls: 0, playsinline: 0, rel: 0, iv_load_policy: 3, fs: 0, disablekb: 1 };',
      options: youtubePlayerParamRestrictions,
    },
    { code: 'interface TrailerPlayerVars { controls: 0; playsinline: 0; }', options: youtubePlayerParamRestrictions },
    { code: "const query = 'rel=0&controls=0';", options: youtubePlayerParamRestrictions },
  ],
  invalid: [
    { code: 'const vars = { playlist: videoId, loop: 1 };', options: youtubePlayerParamRestrictions, errors: 2 },
    { code: "const vars = { 'modestbranding': 1 };", options: youtubePlayerParamRestrictions, errors: 1 },
    { code: 'const vars = { showinfo: 0, autohide: 1 };', options: youtubePlayerParamRestrictions, errors: 2 },
    { code: 'const vars = { controls: 0, autoplay: 1 };', options: youtubePlayerParamRestrictions, errors: 1 },
    { code: "const params = 'playsinline=1&autoplay=1';", options: youtubePlayerParamRestrictions, errors: 1 },
    { code: 'const src = `${base}?loop=1&playlist=${id}`;', options: youtubePlayerParamRestrictions, errors: 1 },
    { code: 'const vars = { controls: 1, playsinline: 0 };', options: youtubePlayerParamRestrictions, errors: 1 },
    { code: "const vars = { 'controls': showControls };", options: youtubePlayerParamRestrictions, errors: 1 },
    { code: 'interface TrailerPlayerVars { controls: 1; playsinline: 1; }', options: youtubePlayerParamRestrictions, errors: 1 },
    { code: "const params = 'playsinline=1&controls=1&rel=0';", options: youtubePlayerParamRestrictions, errors: 1 },
    { code: 'const src = `${base}?rel=0&controls=2`;', options: youtubePlayerParamRestrictions, errors: 1 },
  ],
});

ruleTester.run('no-restricted-syntax (youtube playback start calls)', noRestrictedSyntax, {
  valid: [
    { code: 'player.cueVideoById(videoId);', options: youtubePlaybackStartRestrictions },
    { code: 'player.playVideo();', options: youtubePlaybackStartRestrictions },
    { code: "const command = 'if (!started) { player.playVideo(); }';", options: youtubePlaybackStartRestrictions },
    { code: 'const reset = `player.cueVideoById(${JSON.stringify(id)});`;', options: youtubePlaybackStartRestrictions },
    { code: "const label = 'Seek to the start';", options: youtubePlaybackStartRestrictions },
  ],
  invalid: [
    { code: 'player.loadVideoById(videoId);', options: youtubePlaybackStartRestrictions, errors: 1 },
    { code: 'player.seekTo(0, true);', options: youtubePlaybackStartRestrictions, errors: 1 },
    { code: 'player.cuePlaylist([first, second]);', options: youtubePlaybackStartRestrictions, errors: 1 },
    { code: "const next = 'player.nextVideo();';", options: youtubePlaybackStartRestrictions, errors: 1 },
    { code: 'const load = `player.loadVideoById(${JSON.stringify(id)});`;', options: youtubePlaybackStartRestrictions, errors: 1 },
  ],
});

const jsx = { parserOptions: { ecmaFeatures: { jsx: true } } };

ruleTester.run('no-restricted-syntax (youtube webview navigation)', noRestrictedSyntax, {
  valid: [
    {
      code: '<WebView {...YOUTUBE_EMBED_NAVIGATION} source={{ html, baseUrl: YOUTUBE_EMBED_BASE_URL }} javaScriptEnabled />;',
      options: youtubeWebViewNavigationRestrictions,
      languageOptions: jsx,
    },
    {
      code: "<WebView source={{ uri: loginUrl }} originWhitelist={['https://*']} onShouldStartLoadWithRequest={handle} />;",
      options: youtubeWebViewNavigationRestrictions,
      languageOptions: jsx,
    },
  ],
  invalid: [
    {
      code: '<WebView source={{ html, baseUrl: YOUTUBE_EMBED_BASE_URL }} />;',
      options: youtubeWebViewNavigationRestrictions,
      languageOptions: jsx,
      errors: 1,
    },
    {
      code: "<WebView source={{ html, baseUrl: YOUTUBE_EMBED_BASE_URL }} originWhitelist={['*']} />;",
      options: youtubeWebViewNavigationRestrictions,
      languageOptions: jsx,
      errors: 2,
    },
    {
      code: '<WebView {...YOUTUBE_EMBED_NAVIGATION} source={{ html, baseUrl: YOUTUBE_EMBED_BASE_URL }} onOpenWindow={open} />;',
      options: youtubeWebViewNavigationRestrictions,
      languageOptions: jsx,
      errors: 1,
    },
    {
      code: '<WebView source={{ html, baseUrl: YOUTUBE_EMBED_BASE_URL }} {...YOUTUBE_EMBED_NAVIGATION} onShouldStartLoadWithRequest={allowAll} />;',
      options: youtubeWebViewNavigationRestrictions,
      languageOptions: jsx,
      errors: 1,
    },
  ],
});
