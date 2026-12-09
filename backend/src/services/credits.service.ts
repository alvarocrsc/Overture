import * as tmdbService from './tmdb.service';
import { AppError } from '../utils/app-error';
import { createUpstreamCache } from '../utils/upstream-cache';
import type {
  TmdbAggregateCreditsResult,
  TmdbCreditsResult,
  TmdbSeriesDetail,
} from '../types/tmdb.types';

export type CreditsMediaType = 'film' | 'series';

export interface CreditPerson {
  readonly person_tmdb_id: number;
  readonly person_name: string;
  readonly profile_path: string | null;
  readonly popularity: number | null;
}

export interface CastCredit extends CreditPerson {
  readonly character_name: string | null;
  readonly cast_order: number | null;
}

export interface CrewCredit extends CreditPerson {
  readonly job: string;
  readonly department: string;
}

export interface TitleCredits {
  readonly directors: readonly CreditPerson[];
  readonly cast: readonly CastCredit[];
  readonly crew: readonly CrewCredit[];
}

interface CreditRow {
  role: 'director' | 'actor';
  person_tmdb_id: number;
  person_name: string;
  character_name: string | null;
  profile_path: string | null;
  popularity: number | null;
  cast_order: number | null;
}

export type CreditValues = [
  titleId: number,
  personTmdbId: number,
  personName: string,
  role: CreditRow['role'],
  characterName: string | null,
  profilePath: string | null,
  popularity: number | null,
  castOrder: number | null,
];

interface CreditsKey {
  mediaType: CreditsMediaType;
  tmdbId: number;
}

const CREDITS_CACHE_BYTES = 16 * 1024 * 1024;

const CREDITS_TTL_MS = 24 * 60 * 60 * 1000;

const DEPARTMENT_RANK: Record<string, number> = {
  Creators: 0,
  Directing: 1,
  Writing: 2,
  Production: 3,
  Editing: 4,
  Camera: 5,
  Sound: 6,
  Art: 7,
  'Visual Effects': 8,
  'Costume & Make-Up': 9,
  Lighting: 10,
  Crew: 11,
  Actors: 99,
};

const UNRANKED_DEPARTMENT = 50;

const titleCredits = createUpstreamCache<CreditsKey, TitleCredits>({
  name: 'TMDB credits',
  maxBytes: CREDITS_CACHE_BYTES,
  keyOf: ({ mediaType, tmdbId }) => `${mediaType}:${tmdbId}`,
  ttlMsOf: () => CREDITS_TTL_MS,
  load: ({ mediaType, tmdbId }) =>
    mediaType === 'film' ? loadFilmCredits(tmdbId) : loadSeriesCredits(tmdbId),
});

export function getTitleCredits(mediaType: CreditsMediaType, tmdbId: number): Promise<TitleCredits> {
  return titleCredits({ mediaType, tmdbId });
}

export async function getFilmDirectorName(tmdbId: number): Promise<string | null> {
  try {
    const credits = await getTitleCredits('film', tmdbId);
    return credits.directors[0]?.person_name ?? null;
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 404) return null;
    throw err;
  }
}

// Rows are deduped on role, person and trimmed lowercase character, but the
// unique key's case- and accent-insensitive collation can still treat two of
// them as equal, so every insert of these values ends in ON DUPLICATE KEY UPDATE.
export function toCreditValues(titleId: number, credits: TitleCredits): CreditValues[] {
  return dedupeCreditRows(credits).map((credit) => [
    titleId,
    credit.person_tmdb_id,
    credit.person_name,
    credit.role,
    credit.character_name,
    credit.profile_path,
    credit.popularity,
    credit.cast_order,
  ]);
}

function dedupeCreditRows(credits: TitleCredits): CreditRow[] {
  const directorRows = credits.directors.map<CreditRow>((director) => ({
    role: 'director',
    person_tmdb_id: director.person_tmdb_id,
    person_name: director.person_name,
    character_name: null,
    profile_path: director.profile_path,
    popularity: director.popularity,
    cast_order: null,
  }));
  const actorRows = credits.cast.map<CreditRow>((actor) => ({
    role: 'actor',
    person_tmdb_id: actor.person_tmdb_id,
    person_name: actor.person_name,
    character_name: actor.character_name,
    profile_path: actor.profile_path,
    popularity: actor.popularity,
    cast_order: actor.cast_order,
  }));
  const seen = new Set<string>();
  return [...directorRows, ...actorRows].filter((row) => {
    const key = `${row.role}:${row.person_tmdb_id}:${(row.character_name ?? '').trim().toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function loadFilmCredits(tmdbId: number): Promise<TitleCredits> {
  return toFilmCredits(await tmdbService.getFilmCredits(tmdbId));
}

async function loadSeriesCredits(tmdbId: number): Promise<TitleCredits> {
  const [credits, detail] = await Promise.all([
    tmdbService.getSeriesAggregateCredits(tmdbId),
    tmdbService.getSeriesById(tmdbId),
  ]);
  return toSeriesCredits(credits, detail);
}

function toFilmCredits(credits: TmdbCreditsResult): TitleCredits {
  return {
    directors: credits.crew
      .filter((member) => member.job === 'Director')
      .map((member) => ({
        person_tmdb_id: member.id,
        person_name: member.name,
        profile_path: member.profile_path,
        popularity: member.popularity,
      })),
    cast: credits.cast.map((member) => ({
      person_tmdb_id: member.id,
      person_name: member.name,
      character_name: member.character,
      cast_order: member.order,
      profile_path: member.profile_path,
      popularity: member.popularity,
    })),
    crew: sortCrew(
      credits.crew.map((member) => ({
        person_tmdb_id: member.id,
        person_name: member.name,
        job: member.job,
        department: member.department,
        profile_path: member.profile_path,
        popularity: member.popularity,
      })),
    ),
  };
}

// TMDB reports one aggregate crew entry per person with a `jobs` array; each
// job becomes its own row so the UI can show, say, both Writer and Executive
// Producer. Show creators only appear in /tv/{id}.created_by.
function toSeriesCredits(
  credits: TmdbAggregateCreditsResult,
  detail: TmdbSeriesDetail,
): TitleCredits {
  const jobs = credits.crew.flatMap((member) =>
    member.jobs.map((job) => ({
      person_tmdb_id: member.id,
      person_name: member.name,
      job: job.job,
      department: member.department,
      profile_path: member.profile_path ?? null,
      popularity: member.popularity ?? null,
    })),
  );
  const creators = (detail.created_by ?? []).map((creator) => ({
    person_tmdb_id: creator.id,
    person_name: creator.name,
    job: 'Creator',
    department: 'Creators',
    profile_path: creator.profile_path,
    popularity: null,
  }));
  return {
    directors: jobs
      .filter((member) => member.job === 'Director')
      .map(({ person_tmdb_id, person_name, profile_path, popularity }) => ({
        person_tmdb_id,
        person_name,
        profile_path,
        popularity,
      })),
    cast: credits.cast.map((member) => ({
      person_tmdb_id: member.id,
      person_name: member.name,
      character_name: mostAppearancesCharacter(member.roles),
      cast_order: member.order ?? null,
      profile_path: member.profile_path ?? null,
      popularity: member.popularity ?? null,
    })),
    crew: sortCrew([...creators, ...jobs]),
  };
}

function mostAppearancesCharacter(
  roles: TmdbAggregateCreditsResult['cast'][number]['roles'],
): string | null {
  const [primary] = [...roles].sort((a, b) => b.episode_count - a.episode_count);
  return primary?.character ?? null;
}

function sortCrew(crew: CrewCredit[]): CrewCredit[] {
  return crew.sort((a, b) => {
    const rankA = DEPARTMENT_RANK[a.department] ?? UNRANKED_DEPARTMENT;
    const rankB = DEPARTMENT_RANK[b.department] ?? UNRANKED_DEPARTMENT;
    if (rankA !== rankB) return rankA - rankB;
    return (b.popularity ?? 0) - (a.popularity ?? 0);
  });
}
