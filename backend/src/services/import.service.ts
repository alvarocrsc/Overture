import { randomUUID } from 'crypto';
import { CsvError, parse } from 'csv-parse/sync';
import fs from 'fs';
import type { ResultSetHeader } from 'mysql2/promise';
import { query, execute, executeMany, withTransaction } from '../config/db';
import { tmdbFetch } from '../config/tmdb';
import * as tmdbService from './tmdb.service';
import { upsertFilms } from './films.service';
import type { ImportJob } from '../models/import-job.model';
import type { TmdbSearchResponse } from '../types/tmdb.types';
import { AppError } from '../utils/app-error';
import { mapWithConcurrency } from '../utils/concurrency';
import { logError } from '../utils/log-error';
import { createMemoryBudgetQueue } from '../utils/memory-budget-queue';
import type { QueueTicket } from '../utils/memory-budget-queue';
import { createRateLimiter } from '../utils/rate-limiter';
import { fetchUpstream } from '../utils/upstream-fetch';
import { openZipArchive } from '../utils/zip-archive';
import type { ZipArchive, ZipReadLimits } from '../utils/zip-archive';

const IMPORT_TMDB_REQUESTS_PER_SECOND = 25;

const MAX_LOGGED_ERRORS = 50;

const BOXD_LINK_TIMEOUT_MS = 8000;

const BYTES_PER_MB = 1024 * 1024;

const LETTERBOXD_EXPORT_LIMITS: ZipReadLimits = {
  maxEntryBytes: 32 * BYTES_PER_MB,
  maxTotalBytes: 64 * BYTES_PER_MB,
};

const EXPORT_FILES = {
  diary: 'diary.csv',
  ratings: 'ratings.csv',
  watchlist: 'watchlist.csv',
  reviews: 'reviews.csv',
  likedFilms: 'likes/films.csv',
  profile: 'profile.csv',
} as const;

const IMPORT_MEMORY_BUDGET_BYTES = 1024 * BYTES_PER_MB;

const IMPORT_MEMORY_PER_EXPORT_BYTE = 4;

const MIN_IMPORT_RESERVATION_BYTES = 8 * BYTES_PER_MB;

const MAX_WAITING_IMPORTS = 50;

const INTERRUPTED_STEP = 'interrupted';

const RESTART_FAILURE_MESSAGE =
  'The server restarted before this import could finish. Please import again.';

const RESTART_ERROR_LOG = JSON.stringify([RESTART_FAILURE_MESSAGE]);

const IMPORT_INSTANCE_ID = randomUUID();

const HEARTBEAT_INTERVAL_SECONDS = 15;

const MISSED_HEARTBEATS_BEFORE_STALE = 4;

const STALE_HEARTBEAT_SECONDS = HEARTBEAT_INTERVAL_SECONDS * MISSED_HEARTBEATS_BEFORE_STALE;

const importQueue = createMemoryBudgetQueue({
  budgetBytes: IMPORT_MEMORY_BUDGET_BYTES,
  maxWaiting: MAX_WAITING_IMPORTS,
  onRunFailure: (err) => {
    logError('An import job failed and the failure could not be recorded', err);
  },
});

const waitForTmdbSlot = createRateLimiter(IMPORT_TMDB_REQUESTS_PER_SECOND);

const SEQUENTIAL_ROWS = 1;

const MAX_FAVORITE_FILMS = 4;

type CsvRow = Record<string, string>;

interface LetterboxdExport {
  diary: CsvRow[];
  ratings: CsvRow[];
  watchlist: CsvRow[];
  reviews: CsvRow[];
  likedFilms: CsvRow[];
  profile: CsvRow[];
  parseErrors: string[];
}

const IMPORT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

interface ImportContext {
  userId: number;
  jobId: number;
  filmCache: Map<string, number>;
}

type RowOutcome = 'imported' | 'skipped';

const LETTERBOXD_STAR_TO_RATING = 2;

function letterboxdStarsToRating(stars: string): number {
  return parseFloat(stars) * LETTERBOXD_STAR_TO_RATING;
}

function rowOutcome(insert: ResultSetHeader): RowOutcome {
  return insert.affectedRows === 1 ? 'imported' : 'skipped';
}

function parseLbDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = value.split('/');
  if (parts.length !== 3) return null;
  const [m, d, yy] = parts;
  if (!m || !d || !yy) return null;
  const year = yy.length === 2 ? `20${yy}` : yy;
  return `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

function readLetterboxdExport(zipFilePath: string): LetterboxdExport {
  const archive = openZipArchive(zipFilePath, LETTERBOXD_EXPORT_LIMITS);
  const parseErrors: string[] = [];
  const read = (entryPath: string): CsvRow[] => parseCsv(archive, entryPath, parseErrors);
  return {
    diary: read(EXPORT_FILES.diary),
    ratings: read(EXPORT_FILES.ratings),
    watchlist: read(EXPORT_FILES.watchlist),
    reviews: read(EXPORT_FILES.reviews),
    likedFilms: read(EXPORT_FILES.likedFilms),
    profile: read(EXPORT_FILES.profile),
    parseErrors,
  };
}

function parseCsv(archive: ZipArchive, entryPath: string, parseErrors: string[]): CsvRow[] {
  const content = archive.readText(entryPath);
  if (content === null) return [];
  try {
    return parse<CsvRow>(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: true,
    });
  } catch (err) {
    if (!(err instanceof CsvError)) throw err;
    parseErrors.push(`${entryPath}: ${err.message}`);
    return [];
  }
}

function estimateImportMemory(zipFilePath: string): number {
  const declaredBytes = openZipArchive(zipFilePath, LETTERBOXD_EXPORT_LIMITS).declaredBytes(
    Object.values(EXPORT_FILES),
  );
  return Math.max(MIN_IMPORT_RESERVATION_BYTES, declaredBytes * IMPORT_MEMORY_PER_EXPORT_BYTE);
}

function claimImportSlot(userId: number, zipFilePath: string): QueueTicket {
  const claim = importQueue.claim(userId, estimateImportMemory(zipFilePath));
  if (claim.status === 'duplicate') {
    throw new AppError(
      'You already have an import in progress or waiting to start. Wait for it to finish before starting another.',
      409,
    );
  }
  if (claim.status === 'full') {
    throw new AppError(
      'Too many imports are waiting to start right now. Try again in a few minutes.',
      503,
    );
  }
  if (claim.status === 'closed') {
    throw new AppError('The server is restarting. Try your import again in a minute.', 503);
  }
  return claim.ticket;
}

export async function startImportJob(userId: number, zipFilePath: string): Promise<number> {
  try {
    const ticket = claimImportSlot(userId, zipFilePath);
    const jobId = await insertPendingJob(userId, ticket);
    ticket.start(() => runImportJob(jobId, userId, zipFilePath));
    return jobId;
  } catch (err) {
    await fs.promises.rm(zipFilePath, { force: true });
    throw err;
  }
}

async function insertPendingJob(userId: number, ticket: QueueTicket): Promise<number> {
  try {
    const result = await execute(
      `INSERT INTO import_jobs (user_id, status, instance_id, heartbeat_at) VALUES (?, ?, ?, NOW())`,
      [userId, 'pending', IMPORT_INSTANCE_ID],
    );
    return result.insertId;
  } catch (err) {
    ticket.cancel();
    throw err;
  }
}

export interface ImportWorker {
  shutDown(): Promise<void>;
}

export async function startImportWorker(): Promise<ImportWorker> {
  await failStaleJobs();
  const heartbeat = setInterval(() => {
    refreshHeartbeats().catch((err: unknown) => {
      logError('Could not refresh import job heartbeats', err);
    });
  }, HEARTBEAT_INTERVAL_SECONDS * 1000);
  heartbeat.unref();
  return {
    async shutDown(): Promise<void> {
      importQueue.close();
      clearInterval(heartbeat);
      await failOwnJobs();
    },
  };
}

async function refreshHeartbeats(): Promise<void> {
  await execute(
    `UPDATE import_jobs SET heartbeat_at = NOW() WHERE instance_id = ? AND status IN (?, ?)`,
    [IMPORT_INSTANCE_ID, 'pending', 'processing'],
  );
  await failStaleJobs();
}

async function failStaleJobs(): Promise<void> {
  await execute(
    `UPDATE import_jobs
        SET status = ?, completed_at = NOW(), current_step = ?, error_log = ?
      WHERE status IN (?, ?)
        AND NOT (instance_id <=> ?)
        AND (heartbeat_at IS NULL OR heartbeat_at < NOW() - INTERVAL ? SECOND)`,
    [
      'failed',
      INTERRUPTED_STEP,
      RESTART_ERROR_LOG,
      'pending',
      'processing',
      IMPORT_INSTANCE_ID,
      STALE_HEARTBEAT_SECONDS,
    ],
  );
}

async function failOwnJobs(): Promise<void> {
  await execute(
    `UPDATE import_jobs
        SET status = ?, completed_at = NOW(), current_step = ?, error_log = ?
      WHERE instance_id = ? AND status IN (?, ?)`,
    ['failed', INTERRUPTED_STEP, RESTART_ERROR_LOG, IMPORT_INSTANCE_ID, 'pending', 'processing'],
  );
}

export async function getImportJob(jobId: number, userId: number): Promise<ImportJob | null> {
  const [job] = await query<ImportJob>(
    `SELECT id, user_id, status, total_items, imported_items, skipped_items,
            failed_items, error_log, current_step, started_at, completed_at, created_at, updated_at
     FROM import_jobs
     WHERE id = ? AND user_id = ?`,
    [jobId, userId],
  );
  return job ?? null;
}

async function runImportJob(jobId: number, userId: number, zipFilePath: string): Promise<void> {
  try {
    const source = await inflateStartedExport(jobId, zipFilePath);
    if (source === null) return;
    await processImportJob(userId, jobId, source);
  } catch (err) {
    await markJobFailed(jobId, describeError(err));
  }
}

async function inflateStartedExport(
  jobId: number,
  zipFilePath: string,
): Promise<LetterboxdExport | null> {
  try {
    return (await markJobStarted(jobId)) ? readLetterboxdExport(zipFilePath) : null;
  } finally {
    await fs.promises.rm(zipFilePath, { force: true });
  }
}

async function markJobStarted(jobId: number): Promise<boolean> {
  const result = await execute(
    `UPDATE import_jobs
        SET status = ?, started_at = NOW(), current_step = ?, heartbeat_at = NOW()
      WHERE id = ? AND status = ? AND instance_id = ?`,
    ['processing', 'preparing', jobId, 'pending', IMPORT_INSTANCE_ID],
  );
  return result.affectedRows === 1;
}

async function markJobFailed(jobId: number, message: string): Promise<void> {
  await execute(
    `UPDATE import_jobs
        SET status = ?, completed_at = NOW(), error_log = ?
      WHERE id = ? AND status IN (?, ?)`,
    ['failed', JSON.stringify([message]), jobId, 'pending', 'processing'],
  );
}

async function processImportJob(
  userId: number,
  jobId: number,
  source: LetterboxdExport,
): Promise<void> {
  const ctx: ImportContext = { userId, jobId, filmCache: new Map() };
  const errors: string[] = [...source.parseErrors];

  const {
    diary: diaryRows,
    ratings: ratingsRows,
    watchlist: watchlistRows,
    reviews: reviewsRows,
    likedFilms: likedRows,
    profile: profileRows,
  } = source;

  const total = diaryRows.length + watchlistRows.length + likedRows.length;
  await execute(`UPDATE import_jobs SET total_items = ? WHERE id = ? AND status = ?`, [
    total,
    jobId,
    'processing',
  ]);

  await setStep(jobId, 'profile');
  try {
    await importProfile(ctx, profileRows, errors);
  } catch (err) {
    errors.push(`profile: ${describeError(err)}`);
  }

  await setStep(jobId, 'diary');
  await runCountedSource(ctx, 'diary', diaryRows, importDiaryRow, errors);

  await setStep(jobId, 'ratings');
  let ratingsNew = 0;
  let ratingsDuplicate = 0;
  let ratingsErrored = 0;
  await mapWithConcurrency(ratingsRows, SEQUENTIAL_ROWS, async (row) => {
    try {
      const outcome = await importRatingRow(ctx, row);
      if (outcome === 'imported') ratingsNew += 1;
      else ratingsDuplicate += 1;
    } catch (err) {
      ratingsErrored += 1;
      errors.push(`ratings: ${row['Name']} (${row['Year']}): ${describeError(err)}`);
    }
  });

  await setStep(jobId, 'watchlist');
  await runCountedSource(ctx, 'watchlist', watchlistRows, importWatchlistRow, errors);

  await setStep(jobId, 'likes');
  await runCountedSource(ctx, 'likes', likedRows, importLikedFilmRow, errors);

  await setStep(jobId, 'reviews');
  await mapWithConcurrency(reviewsRows, SEQUENTIAL_ROWS, async (row) => {
    try {
      await importReviewRow(ctx, row);
    } catch (err) {
      errors.push(`reviews: ${row['Name']} (${row['Year']}): ${describeError(err)}`);
    }
  });

  const summary =
    `[import summary] parsed rows — profile:${profileRows.length} ` +
    `diary:${diaryRows.length} ratings:${ratingsRows.length} ` +
    `watchlist:${watchlistRows.length} likes:${likedRows.length} ` +
    `reviews:${reviewsRows.length}; ` +
    `ratings.csv — new:${ratingsNew} duplicate:${ratingsDuplicate} errored:${ratingsErrored}`;
  const log = [summary, ...errors].slice(0, MAX_LOGGED_ERRORS + 1);

  await execute(
    `UPDATE import_jobs
       SET status = ?, completed_at = NOW(), error_log = ?
     WHERE id = ? AND status = ?`,
    ['completed', JSON.stringify(log), jobId, 'processing'],
  );
}

async function runCountedSource(
  ctx: ImportContext,
  label: string,
  rows: Record<string, string>[],
  importer: (ctx: ImportContext, row: Record<string, string>) => Promise<RowOutcome>,
  errors: string[],
): Promise<void> {
  await mapWithConcurrency(rows, SEQUENTIAL_ROWS, async (row) => {
    try {
      const outcome = await importer(ctx, row);
      if (outcome === 'imported') {
        await execute(
          `UPDATE import_jobs SET imported_items = imported_items + 1 WHERE id = ? AND status = ?`,
          [ctx.jobId, 'processing'],
        );
      } else {
        await execute(
          `UPDATE import_jobs SET skipped_items = skipped_items + 1 WHERE id = ? AND status = ?`,
          [ctx.jobId, 'processing'],
        );
      }
    } catch (err) {
      errors.push(`${label}: ${row['Name']} (${row['Year']}): ${describeError(err)}`);
      await execute(
        `UPDATE import_jobs SET failed_items = failed_items + 1 WHERE id = ? AND status = ?`,
        [ctx.jobId, 'processing'],
      );
    }
  });
}

async function importDiaryRow(ctx: ImportContext, row: Record<string, string>): Promise<RowOutcome> {
  const ratingRaw = row['Rating'];
  if (!ratingRaw) {
    return 'skipped';
  }
  const filmId = await resolveFilm(ctx, row['Name'], row['Year']);
  const value = letterboxdStarsToRating(ratingRaw);
  const watchedOn = parseLbDate(row['Watched Date']) ?? parseLbDate(row['Date']);
  const isRewatch = row['Rewatch'] === 'Yes';
  const lbUri = row['Letterboxd URI'] || null;

  const result = await execute(
    `INSERT INTO ratings
       (user_id, film_id, import_job_id, value, watched_on, is_rewatch, letterboxd_uri)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       value          = COALESCE(VALUES(value), value),
       watched_on     = VALUES(watched_on),
       is_rewatch     = is_rewatch OR VALUES(is_rewatch),
       letterboxd_uri = COALESCE(letterboxd_uri, VALUES(letterboxd_uri))`,
    [ctx.userId, filmId, ctx.jobId, value, watchedOn, isRewatch, lbUri],
  );
  return rowOutcome(result);
}

async function importRatingRow(
  ctx: ImportContext,
  row: Record<string, string>,
): Promise<RowOutcome> {
  const ratingRaw = row['Rating'];
  if (!ratingRaw) return 'skipped';
  const filmId = await resolveFilm(ctx, row['Name'], row['Year']);

  const [existing] = await query<{ id: number }>(
    `SELECT id FROM ratings WHERE user_id = ? AND film_id = ? LIMIT 1`,
    [ctx.userId, filmId],
  );
  if (existing) return 'skipped';

  const value = letterboxdStarsToRating(ratingRaw);
  const watchedOn = parseLbDate(row['Date']);
  const lbUri = row['Letterboxd URI'] || null;

  const result = await execute(
    `INSERT INTO ratings
       (user_id, film_id, import_job_id, value, watched_on, is_rewatch, letterboxd_uri)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [ctx.userId, filmId, ctx.jobId, value, watchedOn, lbUri],
  );
  return rowOutcome(result);
}

async function importWatchlistRow(
  ctx: ImportContext,
  row: Record<string, string>,
): Promise<RowOutcome> {
  const filmId = await resolveFilm(ctx, row['Name'], row['Year']);
  const result = await execute(
    `INSERT IGNORE INTO watchlist (user_id, film_id, import_job_id) VALUES (?, ?, ?)`,
    [ctx.userId, filmId, ctx.jobId],
  );
  return rowOutcome(result);
}

async function importLikedFilmRow(
  ctx: ImportContext,
  row: Record<string, string>,
): Promise<RowOutcome> {
  const filmId = await resolveFilm(ctx, row['Name'], row['Year']);
  const result = await execute(
    `INSERT IGNORE INTO title_likes (user_id, film_id) VALUES (?, ?)`,
    [ctx.userId, filmId],
  );
  return rowOutcome(result);
}

async function importReviewRow(ctx: ImportContext, row: Record<string, string>): Promise<void> {
  const body = row['Review']?.trim();
  if (!body) return;

  const filmId = await resolveFilm(ctx, row['Name'], row['Year']).catch(() => null);
  if (filmId === null) return;

  const watchedOn = parseLbDate(row['Watched Date']) ?? parseLbDate(row['Date']);
  const [rating] = await query<{ id: number }>(
    `SELECT r.id
       FROM ratings r
       LEFT JOIN reviews rv ON rv.rating_id = r.id
      WHERE r.user_id = ? AND r.film_id = ?
      ORDER BY (r.watched_on <=> ?) DESC,
               (rv.id IS NULL) DESC,
               r.watched_on DESC, r.created_at DESC, r.id DESC
      LIMIT 1`,
    [ctx.userId, filmId, watchedOn],
  );
  if (!rating) return;

  await execute(
    `INSERT IGNORE INTO reviews
       (rating_id, user_id, import_job_id, body, contains_spoilers, original_date)
     VALUES (?, ?, ?, ?, 0, ?)`,
    [rating.id, ctx.userId, ctx.jobId, body, parseLbDate(row['Date'])],
  );
}

interface FavoriteFilmRef {
  name: string;
  year: string;
}

async function importProfile(
  ctx: ImportContext,
  rows: Record<string, string>[],
  errors: string[],
): Promise<void> {
  const [profile] = rows;
  if (!profile) return;

  const name = profile['Given Name']?.trim();
  if (name) {
    await execute(`UPDATE users SET name = ? WHERE id = ?`, [name, ctx.userId]);
  }
  const bio = profile['Bio']?.trim();
  if (bio) {
    await execute(`UPDATE users SET bio = ? WHERE id = ?`, [bio, ctx.userId]);
  }

  await importFavoriteFilms(ctx, profile['Favorite Films'], errors);
}

async function importFavoriteFilms(
  ctx: ImportContext,
  raw: string | undefined,
  errors: string[],
): Promise<void> {
  const tokens = parseFavoriteTokens(raw);
  if (tokens.length === 0) return;

  const resolved = await mapWithConcurrency(tokens, MAX_FAVORITE_FILMS, async (token) => {
    try {
      const ref = await resolveFavoriteRef(token);
      return ref ? await resolveFilm(ctx, ref.name, ref.year) : null;
    } catch (err) {
      errors.push(`favourites: ${token}: ${describeError(err)}`);
      return null;
    }
  });
  const filmIds = [...new Set(resolved.filter((id): id is number => id !== null))].slice(
    0,
    MAX_FAVORITE_FILMS,
  );
  if (filmIds.length === 0) return;

  await withTransaction(async (tx) => {
    await execute(`DELETE FROM user_favorites WHERE user_id = ?`, [ctx.userId], tx);
    await executeMany(
      `INSERT INTO user_favorites (user_id, film_id, series_id, position) VALUES ?`,
      [filmIds.map((filmId, index) => [ctx.userId, filmId, null, index + 1])],
      tx,
    );
  });
}

function parseFavoriteTokens(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

async function resolveFavoriteRef(token: string): Promise<FavoriteFilmRef | null> {
  let url = token;
  if (/^https?:\/\/boxd\.it\//i.test(token)) {
    const expanded = await expandBoxdLink(token);
    if (!expanded) return null;
    url = expanded;
  }

  const filmAt = url.indexOf('/film/');
  if (filmAt !== -1) {
    const segments = url
      .slice(filmAt + '/film/'.length)
      .replace(/\/+$/, '')
      .split('/');
    const slug = segments[0];
    if (!slug) return null;
    return splitTrailingYear(slug.replace(/-/g, ' ').trim());
  }

  const titled = token.match(/^(.*)\((\d{4})\)\s*$/);
  if (titled) {
    const [, name = '', year = ''] = titled;
    return { name: name.trim(), year };
  }
  return { name: token, year: '' };
}

async function expandBoxdLink(shortUrl: string): Promise<string | null> {
  const res = await fetchUpstream({
    service: 'boxd.it',
    url: new URL(shortUrl),
    label: shortUrl,
    timeoutMs: BOXD_LINK_TIMEOUT_MS,
    init: { redirect: 'manual', headers: { 'User-Agent': IMPORT_USER_AGENT } },
  });
  await res.body?.cancel();
  return res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
}

function splitTrailingYear(words: string): FavoriteFilmRef {
  const match = words.match(/^(.*?)\s(\d{4})$/);
  if (match) {
    const [, name = '', year = ''] = match;
    return { name: name.trim(), year };
  }
  return { name: words, year: '' };
}

async function resolveFilm(ctx: ImportContext, name: string, year: string): Promise<number> {
  const key = `${name}\u0000${year}`;
  const memoised = ctx.filmCache.get(key);
  if (memoised !== undefined) return memoised;

  const candidates = await query<{ id: number }>(
    `SELECT id FROM films WHERE title = ? AND YEAR(release_date) = ? LIMIT 2`,
    [name, year],
  );
  const [first] = candidates;
  if (candidates.length === 1 && first) {
    ctx.filmCache.set(key, first.id);
    return first.id;
  }

  const tmdbId = await searchTmdbFilmId(name, year);
  if (tmdbId === null) throw new Error('Not found on TMDB');
  const filmId = await cacheFilm(tmdbId);
  ctx.filmCache.set(key, filmId);
  return filmId;
}

async function searchTmdbFilmId(name: string, year: string): Promise<number | null> {
  const withYear = await tmdbSearch(name, year);
  if (withYear !== null) return withYear;
  return tmdbSearch(name, undefined);
}

async function tmdbSearch(name: string, year: string | undefined): Promise<number | null> {
  const params: Record<string, string> = { query: name, page: '1' };
  if (year) params['year'] = year;
  await waitForTmdbSlot();
  const res = await tmdbFetch<TmdbSearchResponse>('/search/movie', params);
  return res.results[0]?.id ?? null;
}

async function cacheFilm(tmdbId: number): Promise<number> {
  const [existing] = await query<{ id: number }>(
    `SELECT id FROM films WHERE tmdb_id = ? LIMIT 1`,
    [tmdbId],
  );
  if (existing) return existing.id;

  await waitForTmdbSlot();
  const detail = await tmdbService.getFilmById(tmdbId);
  await upsertFilms([detail]);

  const [inserted] = await query<{ id: number }>(
    `SELECT id FROM films WHERE tmdb_id = ? LIMIT 1`,
    [tmdbId],
  );
  if (!inserted) throw new Error('Film cache write failed unexpectedly');
  return inserted.id;
}

async function setStep(jobId: number, step: string): Promise<void> {
  await execute(`UPDATE import_jobs SET current_step = ? WHERE id = ? AND status = ?`, [
    step,
    jobId,
    'processing',
  ]);
}

function describeError(err: unknown): string {
  if (err instanceof AppError) return err.logDetail ?? err.message;
  return err instanceof Error ? err.message : String(err);
}
