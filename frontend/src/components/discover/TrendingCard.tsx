import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import { Colors, FontFamily } from '@/src/lib/colors';
import { backdropUrl } from '@/src/lib/tmdb';
import { useAutoplayClearance } from '@/src/hooks/use-autoplay-clearance';
import { useTitleTrailer } from '@/src/hooks/use-title-trailer';
import { useWatchlistToggle } from '@/src/hooks/use-watchlist';
import type { PlayerPlayback } from '@/src/lib/youtube-embed';
import YoutubeBackgroundPlayer from './YoutubeBackgroundPlayer';

export interface TrendingFilm {
  tmdb_id: number;
  title: string;
  overview: string;
  backdrop_path: string | null;
  poster_path: string | null;
  release_date: string | null;
  tmdb_rating: number | null;
  director: string | null;
}

interface Props {
  film: TrendingFilm | null;
  cardWidth: number;
  active?: boolean;
  isNext?: boolean;
  prepareWhenNext?: boolean;
  trailerEnabled?: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
  onTrailerPlaying?: () => void;
  onPress?: () => void;
}

const BACKDROP_ASPECT = 186 / 350;

function cardPlayback(active: boolean, clear: boolean): PlayerPlayback {
  if (!active) return 'cued';
  return clear ? 'playing' : 'paused';
}

export default function TrendingCard({
  film,
  cardWidth,
  active = false,
  isNext = false,
  prepareWhenNext = false,
  trailerEnabled = false,
  muted = true,
  onToggleMute,
  onTrailerPlaying,
  onPress,
}: Props): React.JSX.Element {
  const backdropHeight = Math.round(cardWidth * BACKDROP_ASPECT);
  const backdropRef = useAnimatedRef<Animated.View>();
  const [isReady, setIsReady] = useState(false);
  const [playerMounted, setPlayerMounted] = useState(false);
  const [trailerEnded, setTrailerEnded] = useState(false);
  const { data: trailerKey } = useTitleTrailer('film', film?.tmdb_id, trailerEnabled);
  const watchlist = useWatchlistToggle(film?.tmdb_id ?? 0, 'film');
  const hasTrailer = Boolean(trailerKey);
  const canPlay = active && hasTrailer && !trailerEnded;
  const clear = useAutoplayClearance(backdropRef, { enabled: canPlay });
  const keepsPlayer = canPlay || (isNext && hasTrailer);
  const mountsPlayer = (canPlay && clear) || (isNext && prepareWhenNext && hasTrailer);

  useEffect(() => {
    if (!active) setTrailerEnded(false);
    if (!active && !isNext) {
      setPlayerMounted(false);
      setIsReady(false);
    }
  }, [active, isNext]);

  useEffect(() => {
    if (mountsPlayer) setPlayerMounted(true);
  }, [mountsPlayer]);

  if (!film) {
    return (
      <View style={[styles.card, { width: cardWidth }]}>
        <View style={[styles.backdropWrapper, { width: cardWidth, height: backdropHeight }, styles.skeleton]} />
        <View style={[styles.skeletonLine, styles.skeletonLineWide]} />
        <View style={[styles.skeletonLine, styles.skeletonLineNarrow]} />
      </View>
    );
  }

  const year = film.release_date ? film.release_date.slice(0, 4) : null;
  const ratingDisplay =
    film.tmdb_rating != null ? (film.tmdb_rating / 2).toFixed(1) : null;
  const backdropUri = backdropUrl(film.backdrop_path, 'w780');
  const showPlayer = playerMounted && keepsPlayer;

  function handleTrailerPlaying(): void {
    if (active) onTrailerPlaying?.();
  }

  function handleTrailerEnded(): void {
    setTrailerEnded(true);
    setPlayerMounted(false);
    setIsReady(false);
  }

  return (
    <View style={[styles.card, { width: cardWidth }]}>
      <Animated.View
        ref={backdropRef}
        collapsable={false}
        style={[styles.backdropWrapper, { width: cardWidth, height: backdropHeight }]}
      >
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

        {showPlayer && trailerKey && (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <YoutubeBackgroundPlayer
              videoId={trailerKey}
              width={cardWidth}
              height={backdropHeight}
              muted={muted}
              playback={cardPlayback(active, clear)}
              onReady={() => setIsReady(true)}
              onPlaying={handleTrailerPlaying}
              onEnded={handleTrailerEnded}
            />
          </View>
        )}

        <Pressable onPress={onPress} style={StyleSheet.absoluteFill} />

        {active && showPlayer && isReady && onToggleMute && (
          <Pressable
            onPress={onToggleMute}
            hitSlop={10}
            style={styles.muteButton}
          >
            <Ionicons
              name={muted ? 'volume-mute' : 'volume-high'}
              size={14}
              color={Colors.white}
            />
          </Pressable>
        )}

        <View style={styles.infoOverlay} pointerEvents="none">
          {ratingDisplay && (
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={11} color={Colors.accentBlue} style={styles.ratingIcon} />
              <Text style={styles.ratingText}>{ratingDisplay}</Text>
            </View>
          )}
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {film.title}
            </Text>
            {(year || film.director) && (
              <Text style={styles.directorLine} numberOfLines={2}>
                {year && <Text style={styles.year}>{year}</Text>}
                {year && film.director ? '   ·   ' : ''}
                {film.director && (
                  <>
                    <Text style={styles.directedBy}>DIRECTED BY</Text>
                    {'\n'}
                    <Text style={styles.directorName}>{film.director}</Text>
                  </>
                )}
              </Text>
            )}
          </View>
        </View>
      </Animated.View>

      <View style={styles.bottomRow}>
        <Text style={styles.overview} numberOfLines={3}>
          {film.overview}
        </Text>
        <Pressable
          onPress={watchlist.toggle}
          hitSlop={10}
          style={styles.bookmarkButton}
        >
          <Ionicons
            name={watchlist.inWatchlist ? 'bookmark' : 'bookmark-outline'}
            size={20}
            color={Colors.white}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {},
  backdropWrapper: {
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#1a1a1a',
  },
  backdropFallback: {
    backgroundColor: '#1a1a1a',
  },
  skeleton: {
    backgroundColor: '#1a1a1a',
  },
  skeletonLine: {
    height: 10,
    borderRadius: 4,
    backgroundColor: '#1a1a1a',
    marginTop: 12,
  },
  skeletonLineWide: {
    width: '90%',
  },
  skeletonLineNarrow: {
    width: '60%',
    marginTop: 8,
  },
  muteButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoOverlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 12,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: -2,
  },
  ratingIcon: {
    marginBottom: 2.5,
    marginRight: -1,
  },
  ratingText: {
    fontFamily: FontFamily.black,
    fontSize: 14,
    color: Colors.accentBlue,
    marginLeft: 4,
    lineHeight: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    fontFamily: FontFamily.extraBold,
    fontSize: 20,
    color: Colors.white,
    letterSpacing: -1,
    marginRight: 8,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  directorLine: {
    fontFamily: FontFamily.light,
    fontSize: 10,
    color: Colors.white,
    textAlign: 'right',
    lineHeight: 12,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  year: {
    fontFamily: FontFamily.semiBold,
    color: Colors.accentBlue,
  },
  directedBy: {
    fontFamily: FontFamily.semiBold,
    color: Colors.white,
  },
  directorName: {
    fontFamily: FontFamily.light,
    color: Colors.white,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 10,
  },
  overview: {
    flex: 1,
    fontFamily: FontFamily.light,
    fontSize: 13,
    color: Colors.white,
    letterSpacing: -0.5,
    lineHeight: 15,
    marginRight: 12,
  },
  bookmarkButton: {
    paddingTop: 2,
  },
});
