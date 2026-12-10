import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import YoutubeBackgroundPlayer from '@/src/components/discover/YoutubeBackgroundPlayer';
import { TRAILER_BACKDROP_FADE_MS } from '@/src/lib/colors';
import type { PlayerPlayback } from '@/src/lib/youtube-embed';

interface BackdropTrailerProps {
  backdropUri: string | null;
  videoId: string | null;
  width: number;
  height: number;
  muted: boolean;
  playback: PlayerPlayback;
  onReady: () => void;
  onPlaying?: () => void;
  onEnded: () => void;
}

export default function BackdropTrailer({
  backdropUri,
  videoId,
  width,
  height,
  muted,
  playback,
  onReady,
  onPlaying,
  onEnded,
}: BackdropTrailerProps): React.JSX.Element {
  const [videoVisible, setVideoVisible] = useState(false);
  const [covered, setCovered] = useState(true);
  const [ending, setEnding] = useState(false);
  const cover = useSharedValue(1);
  const hasPlayer = videoId !== null;

  useEffect(() => {
    if (!hasPlayer) {
      setVideoVisible(false);
      setCovered(true);
      setEnding(false);
    }
  }, [hasPlayer]);

  useEffect(() => {
    if (!hasPlayer) {
      cancelAnimation(cover);
      cover.value = 1;
      return;
    }
    cover.value = withTiming(
      videoVisible ? 0 : 1,
      { duration: TRAILER_BACKDROP_FADE_MS },
      (finished) => {
        if (finished && !videoVisible) scheduleOnRN(setCovered, true);
      },
    );
  }, [cover, hasPlayer, videoVisible]);

  useEffect(() => {
    if (ending && covered) onEnded();
  }, [ending, covered, onEnded]);

  const coverStyle = useAnimatedStyle(() => ({ opacity: hasPlayer ? cover.value : 1 }));

  function handlePlayingChange(playing: boolean): void {
    if (playing) {
      setCovered(false);
      onPlaying?.();
    }
    setVideoVisible(playing);
  }

  function handleEnded(): void {
    setEnding(true);
    setVideoVisible(false);
  }

  return (
    <>
      {videoId !== null && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <YoutubeBackgroundPlayer
            videoId={videoId}
            width={width}
            height={height}
            muted={muted}
            playback={ending ? 'paused' : playback}
            onReady={onReady}
            onPlayingChange={handlePlayingChange}
            onEnded={handleEnded}
          />
        </View>
      )}

      <Animated.View style={[StyleSheet.absoluteFill, coverStyle]} pointerEvents="none">
        {backdropUri ? (
          <Image
            source={{ uri: backdropUri }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={0}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.backdropFallback]} />
        )}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  backdropFallback: {
    backgroundColor: '#1a1a1a',
  },
});
