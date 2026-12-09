import { query, queryMany, execute, sqlInteger } from '../config/db';
import { tmdbFetch } from '../config/tmdb';
import { AppError } from '../utils/app-error';
import { getFilmDirectorName } from './credits.service';
import { upsertFilms } from './films.service';
import { upsertSeriesBatch } from './series.service';
import type {
  TmdbSearchResponse,
  TmdbTvSearchResponse,
  TmdbPersonSearchResponse,
  TmdbSeriesDetail,
} from '../types/tmdb.types';

export interface FilmResult {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_date: string;
  overview: string;
  director: string | null;
  media_type: 'film';
}

export interface SeriesResult {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  first_air_date: string;
  overview: string;
  creator: string | null;
  media_type: 'series';
}

export interface PersonResult {
  tmdb_id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string;
  known_for: string | null;
  media_type: 'person';
}

export interface ListSearchResult {
  id: number;
  title: string;
  description: string | null;
  items_count: number;
  owner_username: string;
  owner_avatar: string | null;
  media_type: 'list';
}

export interface MemberResult {
  id: number;
  username: string;
  name: string | null;
  avatar_url: string | null;
  is_following?: boolean;
  media_type: 'member';
}

export interface RecentSearchRow {
  id: number;
  type: 'film' | 'series' | 'person' | 'list' | 'member';
  result_id: number;
  display_title: string | null;
  display_subtitle: string | null;
  thumbnail_url: string | null;
  searched_at: Date;
  is_following: 1 | null;
}

type RecentType = 'film' | 'series' | 'person' | 'list' | 'member';

interface ListDbRow {
  id: number;
  title: string;
  description: string | null;
  items_count: number;
  owner_username: string;
  owner_avatar: string | null;
}

interface MemberDbRow {
  id: number;
  username: string;
  name: string | null;
  avatar_url: string | null;
}

interface RecentSearchOwnerRow {
  id: number;
  user_id: number;
}

type TypedSearchResult =
  | FilmResult
  | SeriesResult
  | PersonResult
  | ListSearchResult
  | MemberResult;

interface AllSearchData {
  films: FilmResult[];
  series: SeriesResult[];
  people: PersonResult[];
  lists: ListSearchResult[];
  members: MemberResult[];
}

export type SearchResponse =
  | { data: TypedSearchResult[]; total: number; page: number; limit: number }
  | { data: AllSearchData };

function packSubtitle(primary: string | null, secondary: string | null): string | null {
  if (primary && secondary) return `${primary}::${secondary}`;
  return primary ?? secondary ?? null;
}

function resolveSearchType(raw: string | undefined): RecentType | 'all' | 'media' {
  const valid = ['film', 'series', 'person', 'list', 'member', 'all', 'media'] as const;
  if (raw && (valid as readonly string[]).includes(raw)) {
    return raw as RecentType | 'all' | 'media';
  }
  return 'all';
}

async function fetchCreator(tmdbId: number): Promise<string | null> {
  try {
    const detail = await tmdbFetch<TmdbSeriesDetail & { created_by?: Array<{ name: string }> }>(
      `/tv/${tmdbId}`,
    );
    return detail.created_by?.[0]?.name ?? null;
  } catch {
    return null;
  }
}

async function applyFilmPosterOverrides(
  results: Array<{ tmdb_id: number; poster_path: string | null }>,
  viewerId: number | null,
): Promise<void> {
  if (viewerId === null || results.length === 0) return;
  const ids = results.map((r) => r.tmdb_id);
  const rows = await queryMany<{ tmdb_id: number; custom_poster_path: string | null }>(
    `SELECT f.tmdb_id, p.custom_poster_path
     FROM user_title_display_prefs p
     JOIN films f ON f.id = p.film_id
     WHERE p.user_id = ? AND f.tmdb_id IN (?) AND p.custom_poster_path IS NOT NULL`,
    [viewerId, ids],
  );
  if (rows.length === 0) return;
  const map = new Map(rows.map((r) => [r.tmdb_id, r.custom_poster_path]));
  for (const r of results) {
    const override = map.get(r.tmdb_id);
    if (override) r.poster_path = override;
  }
}

async function applySeriesPosterOverrides(
  results: Array<{ tmdb_id: number; poster_path: string | null }>,
  viewerId: number | null,
): Promise<void> {
  if (viewerId === null || results.length === 0) return;
  const ids = results.map((r) => r.tmdb_id);
  const rows = await queryMany<{ tmdb_id: number; custom_poster_path: string | null }>(
    `SELECT s.tmdb_id, p.custom_poster_path
     FROM user_title_display_prefs p
     JOIN series s ON s.id = p.series_id
     WHERE p.user_id = ? AND s.tmdb_id IN (?) AND p.custom_poster_path IS NOT NULL`,
    [viewerId, ids],
  );
  if (rows.length === 0) return;
  const map = new Map(rows.map((r) => [r.tmdb_id, r.custom_poster_path]));
  for (const r of results) {
    const override = map.get(r.tmdb_id);
    if (override) r.poster_path = override;
  }
}

async function fetchFilmResults(
  q: string,
  limit: number,
  page: number,
  viewerId: number | null = null,
): Promise<{ results: FilmResult[]; total: number }> {
  const data = await tmdbFetch<TmdbSearchResponse>('/search/movie', {
    query: q,
    page: String(page),
  });
  const slice = data.results.slice(0, limit);
  const [directors] = await Promise.all([
    Promise.all(slice.map((m) => getFilmDirectorName(m.id))),
    upsertFilms(slice),
  ]);
  const results = slice.map((m, i) => ({
    tmdb_id: m.id,
    title: m.title,
    poster_path: m.poster_path,
    release_date: m.release_date,
    overview: m.overview,
    director: directors[i] ?? null,
    media_type: 'film' as const,
  }));
  await applyFilmPosterOverrides(results, viewerId);
  return { results, total: data.total_results };
}

async function fetchSeriesResults(
  q: string,
  limit: number,
  page: number,
  viewerId: number | null = null,
): Promise<{ results: SeriesResult[]; total: number }> {
  const data = await tmdbFetch<TmdbTvSearchResponse>('/search/tv', {
    query: q,
    page: String(page),
  });
  const slice = data.results.slice(0, limit);
  const [creators] = await Promise.all([
    Promise.all(slice.map((s) => fetchCreator(s.id))),
    upsertSeriesBatch(slice),
  ]);
  const results = slice.map((s, i) => ({
    tmdb_id: s.id,
    title: s.name,
    poster_path: s.poster_path,
    first_air_date: s.first_air_date,
    overview: s.overview,
    creator: creators[i] ?? null,
    media_type: 'series' as const,
  }));
  await applySeriesPosterOverrides(results, viewerId);
  return { results, total: data.total_results };
}

async function fetchPersonResults(
  q: string,
  limit: number,
  page: number,
): Promise<{ results: PersonResult[]; total: number }> {
  const data = await tmdbFetch<TmdbPersonSearchResponse>('/search/person', {
    query: q,
    page: String(page),
  });
  const results = data.results.slice(0, limit).map((p) => {
    const firstKnown = p.known_for[0];
    const knownFor = firstKnown ? (firstKnown.title ?? firstKnown.name ?? null) : null;
    return {
      tmdb_id: p.id,
      name: p.name,
      profile_path: p.profile_path,
      known_for_department: p.known_for_department,
      known_for: knownFor,
      media_type: 'person' as const,
    };
  });
  return { results, total: data.total_results };
}

async function fetchListResults(
  q: string,
  limit: number,
  page: number,
): Promise<{ results: ListSearchResult[]; total: number }> {
  const offset = (page - 1) * limit;

  const [countRow] = await query<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM lists l
     WHERE l.is_public = 1 AND l.title LIKE CONCAT('%', ?, '%')`,
    [q],
  );
  const total = countRow.total;

  const rows = await query<ListDbRow>(
    `SELECT l.id, l.title, l.description, l.items_count,
            u.username AS owner_username, u.avatar_url AS owner_avatar
     FROM lists l
     JOIN users u ON l.user_id = u.id
     WHERE l.is_public = 1 AND l.title LIKE CONCAT('%', ?, '%')
     LIMIT ? OFFSET ?`,
    [q, sqlInteger(limit), sqlInteger(offset)],
  );

  const results = rows.map((r) => ({ ...r, media_type: 'list' as const }));
  return { results, total };
}

async function fetchMemberResults(
  q: string,
  limit: number,
  page: number,
  viewerId: number | null = null,
): Promise<{ results: MemberResult[]; total: number }> {
  const offset = (page - 1) * limit;

  const [countRow] = await query<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM users
     WHERE username LIKE CONCAT('%', ?, '%') OR name LIKE CONCAT('%', ?, '%')`,
    [q, q],
  );
  const total = countRow.total;

  interface MemberWithFollow extends MemberDbRow {
    is_following: number | null;
  }

  const rows = await query<MemberWithFollow>(
    `SELECT u.id, u.username, u.name, u.avatar_url,
            (SELECT 1 FROM follows WHERE follower_id = ? AND following_id = u.id LIMIT 1) AS is_following
     FROM users u
     WHERE u.username LIKE CONCAT('%', ?, '%') OR u.name LIKE CONCAT('%', ?, '%')
     LIMIT ? OFFSET ?`,
    [viewerId, q, q, sqlInteger(limit), sqlInteger(offset)],
  );

  const results: MemberResult[] = rows.map((r) => ({
    id: r.id,
    username: r.username,
    name: r.name,
    avatar_url: r.avatar_url,
    ...(viewerId != null ? { is_following: r.is_following === 1 } : {}),
    media_type: 'member' as const,
  }));
  return { results, total };
}

async function saveRecentSearchEntry(
  userId: number,
  type: RecentType,
  resultId: number,
  displayTitle: string | null,
  displaySubtitle: string | null,
  thumbnailUrl: string | null,
): Promise<void> {
  await execute(
    `INSERT INTO recent_searches
       (user_id, type, result_id, display_title, display_subtitle, thumbnail_url, searched_at)
     VALUES (?, ?, ?, ?, ?, ?, NOW())
     ON DUPLICATE KEY UPDATE searched_at = NOW()`,
    [userId, type, resultId, displayTitle, displaySubtitle, thumbnailUrl],
  );
}

async function runTypedSearch(
  q: string,
  type: RecentType,
  limit: number,
  page: number,
  viewerId: number | null = null,
): Promise<{ data: TypedSearchResult[]; total: number; page: number; limit: number }> {
  switch (type) {
    case 'film': {
      const { results, total } = await fetchFilmResults(q, limit, page, viewerId);
      return { data: results, total, page, limit };
    }
    case 'series': {
      const { results, total } = await fetchSeriesResults(q, limit, page, viewerId);
      return { data: results, total, page, limit };
    }
    case 'person': {
      const { results, total } = await fetchPersonResults(q, limit, page);
      return { data: results, total, page, limit };
    }
    case 'list': {
      const { results, total } = await fetchListResults(q, limit, page);
      return { data: results, total, page, limit };
    }
    case 'member': {
      const { results, total } = await fetchMemberResults(q, limit, page, viewerId);
      return { data: results, total, page, limit };
    }
    default: {
      const _exhaustive: never = type;
      throw new AppError(`Unknown search type: ${String(_exhaustive)}`, 400);
    }
  }
}

async function runMediaSearch(
  q: string,
  limit: number,
  page: number,
  viewerId: number | null = null,
): Promise<{ data: TypedSearchResult[]; total: number; page: number; limit: number }> {
  const perSource = Math.ceil(limit / 2);
  const [filmsRes, seriesRes] = await Promise.all([
    fetchFilmResults(q, perSource, page, viewerId),
    fetchSeriesResults(q, perSource, page, viewerId),
  ]);
  const interleaved: TypedSearchResult[] = [];
  const maxLen = Math.max(filmsRes.results.length, seriesRes.results.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < filmsRes.results.length) interleaved.push(filmsRes.results[i]);
    if (i < seriesRes.results.length) interleaved.push(seriesRes.results[i]);
  }
  return {
    data: interleaved.slice(0, limit),
    total: filmsRes.total + seriesRes.total,
    page,
    limit,
  };
}

async function runAllSearch(
  q: string,
  viewerId: number | null = null,
): Promise<{ data: AllSearchData }> {
  const [films, series, people, lists, members] = await Promise.all([
    fetchFilmResults(q, 5, 1, viewerId),
    fetchSeriesResults(q, 5, 1, viewerId),
    fetchPersonResults(q, 5, 1),
    fetchListResults(q, 5, 1),
    fetchMemberResults(q, 5, 1, viewerId),
  ]);

  return {
    data: {
      films: films.results,
      series: series.results,
      people: people.results,
      lists: lists.results,
      members: members.results,
    },
  };
}

export async function search(
  rawQ: string,
  rawType: string | undefined,
  limit: number,
  page: number,
  viewerId: number | null = null,
): Promise<SearchResponse> {
  const q = rawQ.trim();
  if (!q) throw new AppError('Query required', 400);

  const type = resolveSearchType(rawType);
  const clampedLimit = Math.min(limit, 20);

  if (type === 'all') {
    return runAllSearch(q, viewerId);
  }
  if (type === 'media') {
    return runMediaSearch(q, clampedLimit, page, viewerId);
  }
  return runTypedSearch(q, type, clampedLimit, page, viewerId);
}

export interface RecordRecentSearchInput {
  type: RecentType;
  resultId: number;
  displayTitle: string;
  primary: string | null;
  secondary: string | null;
  thumbnailUrl: string | null;
}

export async function recordRecentSearch(
  userId: number,
  input: RecordRecentSearchInput,
): Promise<void> {
  const subtitle = packSubtitle(input.primary, input.secondary);
  await saveRecentSearchEntry(
    userId,
    input.type,
    input.resultId,
    input.displayTitle || null,
    subtitle,
    input.thumbnailUrl,
  );
}

export async function getRecentSearches(userId: number): Promise<RecentSearchRow[]> {
  return query<RecentSearchRow>(
    `SELECT id, type, result_id, display_title, display_subtitle, thumbnail_url, searched_at,
            CASE WHEN type = 'member'
              THEN (SELECT 1 FROM follows WHERE follower_id = ? AND following_id = result_id LIMIT 1)
              ELSE NULL
            END AS is_following
     FROM recent_searches
     WHERE user_id = ?
     ORDER BY searched_at DESC
     LIMIT 10`,
    [userId, userId],
  );
}

export async function deleteRecentSearch(searchId: number, userId: number): Promise<void> {
  const [row] = await query<RecentSearchOwnerRow>(
    `SELECT id, user_id FROM recent_searches WHERE id = ?`,
    [searchId],
  );
  if (!row) throw new AppError('Search not found', 404);
  if (row.user_id !== userId) throw new AppError('Forbidden', 403);
  await execute(`DELETE FROM recent_searches WHERE id = ?`, [searchId]);
}

export async function clearRecentSearches(userId: number): Promise<void> {
  await execute(`DELETE FROM recent_searches WHERE user_id = ?`, [userId]);
}
