import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  buildTrailerPlayerHtml,
  YOUTUBE_EMBED_BASE_URL,
  YOUTUBE_EMBED_NAVIGATION,
  youtubeNavigation,
} from './youtube-embed';

const openURL = vi.hoisted(() => vi.fn((_url: string) => Promise.resolve(true)));

vi.mock('react-native', () => ({ Platform: { OS: 'ios' }, Linking: { openURL } }));
vi.mock('expo-constants', () => ({
  default: { expoConfig: { ios: { bundleIdentifier: 'com.example.app' } } },
}));

const EMBED_FRAME = /<iframe\s+src="([^"]+)"/.exec(buildTrailerPlayerHtml('abc'))?.[1] ?? '';
const WATCH_PAGE = 'https://www.youtube.com/watch?v=abc';

type NavigationType = 'click' | 'other';

interface Navigation {
  url: string;
  isTopFrame: boolean;
  navigationType: NavigationType;
}

function topFrame(url: string, navigationType: NavigationType = 'click'): Navigation {
  return { url, isTopFrame: true, navigationType };
}

function subframe(url: string, navigationType: NavigationType): Navigation {
  return { url, isTopFrame: false, navigationType };
}

beforeEach(() => {
  openURL.mockClear();
});

describe('youtubeNavigation', () => {
  it('loads the embed page in place', () => {
    expect(YOUTUBE_EMBED_BASE_URL).toBe('https://com.example.app');
    expect(youtubeNavigation(topFrame('https://com.example.app', 'other'))).toBe('load');
    expect(youtubeNavigation(topFrame('https://com.example.app/', 'other'))).toBe('load');
  });

  it('loads the player frames in place, also when Android reports them as top-frame', () => {
    expect(EMBED_FRAME).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/abc\?/);
    expect(youtubeNavigation(subframe(EMBED_FRAME, 'other'))).toBe('load');
    expect(youtubeNavigation(topFrame(EMBED_FRAME, 'other'))).toBe('load');
    expect(youtubeNavigation(subframe('about:blank', 'other'))).toBe('load');
    expect(youtubeNavigation(subframe('about:srcdoc', 'other'))).toBe('load');
  });

  it('opens YouTube and every other site outside the app', () => {
    expect(youtubeNavigation(topFrame(WATCH_PAGE))).toBe('open-outside');
    expect(youtubeNavigation(topFrame('https://youtu.be/abc'))).toBe('open-outside');
    expect(youtubeNavigation(topFrame('https://m.youtube.com/@channel'))).toBe('open-outside');
    expect(youtubeNavigation(topFrame('https://www.youtube-nocookie.com/watch?v=abc'))).toBe('open-outside');
    expect(youtubeNavigation(topFrame('https://www.youtube.com.example.org/embed/abc'))).toBe('open-outside');
    expect(youtubeNavigation(topFrame('http://example.org/'))).toBe('open-outside');
    expect(youtubeNavigation(subframe(WATCH_PAGE, 'click'))).toBe('open-outside');
  });

  it('blocks frames the player did not open and non-web schemes', () => {
    expect(youtubeNavigation(subframe('https://ads.example.org/frame', 'other'))).toBe('block');
    expect(youtubeNavigation(topFrame('intent://watch?v=abc#Intent;scheme=vnd.youtube;end'))).toBe('block');
    expect(youtubeNavigation(topFrame('youtube://watch?v=abc'))).toBe('block');
    expect(youtubeNavigation(topFrame('about:settings'))).toBe('block');
  });
});

describe('YOUTUBE_EMBED_NAVIGATION', () => {
  it('lets in-place loads through without leaving the app', () => {
    expect(YOUTUBE_EMBED_NAVIGATION.onShouldStartLoadWithRequest(subframe(EMBED_FRAME, 'other'))).toBe(true);
    expect(openURL).not.toHaveBeenCalled();
  });

  it('cancels a navigation away and opens it with Linking', () => {
    expect(YOUTUBE_EMBED_NAVIGATION.onShouldStartLoadWithRequest(topFrame(WATCH_PAGE))).toBe(false);
    expect(openURL).toHaveBeenCalledWith(WATCH_PAGE);
  });

  it('cancels a blocked navigation without opening anything', () => {
    expect(
      YOUTUBE_EMBED_NAVIGATION.onShouldStartLoadWithRequest(subframe('https://ads.example.org/frame', 'other')),
    ).toBe(false);
    expect(openURL).not.toHaveBeenCalled();
  });

  it('opens every new-window request with Linking, never in place', () => {
    YOUTUBE_EMBED_NAVIGATION.onOpenWindow({ nativeEvent: { targetUrl: WATCH_PAGE } });
    expect(openURL).toHaveBeenCalledWith(WATCH_PAGE);
  });

  it('ignores a new-window request that is not a web address', () => {
    YOUTUBE_EMBED_NAVIGATION.onOpenWindow({ nativeEvent: { targetUrl: 'youtube://watch?v=abc' } });
    expect(openURL).not.toHaveBeenCalled();
  });
});
