export type SearchResultType = 'film' | 'series' | 'person' | 'list' | 'member';

export interface FilmSearchResult {
  type: 'film';
  tmdbId: number;
  title: string;
  posterPath: string | null;
  year: string | null;
  director: string | null;
}

export interface SeriesSearchResult {
  type: 'series';
  tmdbId: number;
  title: string;
  posterPath: string | null;
  year: string | null;
  creator: string | null;
}

export interface PersonSearchResult {
  type: 'person';
  tmdbId: number;
  name: string;
  profilePath: string | null;
  role: string;
  knownFor: string | null;
}

export interface ListSearchResultItem {
  type: 'list';
  id: number;
  title: string;
  itemsCount: number;
  ownerUsername: string;
  posterPaths: (string | null)[];
}

export interface MemberSearchResult {
  type: 'member';
  id: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isFollowing?: boolean;
}

export type SearchResult =
  | FilmSearchResult
  | SeriesSearchResult
  | PersonSearchResult
  | ListSearchResultItem
  | MemberSearchResult;
