export type StatsPeriod = 'month' | 'year' | 'all';

export interface StatsOverview {
  total_logged: number;
  films_count: number;
  series_count: number;
  rewatch_count: number;
  avg_rating: number;
  avg_per_week: number;
  review_count: number;
  percentile: string;
}

export interface StatsTime {
  film_minutes: number;
  series_minutes: number;
  total_minutes: number;
  total_days: number;
}

export interface GenreEntry {
  id: number;
  name: string;
  count: number;
}

export interface DecadeEntry {
  decade: number;
  count: number;
}

export interface MostWatchedPerson {
  person_tmdb_id: number;
  person_name: string;
  profile_path: string | null;
  film_count: number;
}

export interface MostWatchedData {
  directors: MostWatchedPerson[];
  actors: MostWatchedPerson[];
}

export interface CalendarEntry {
  date: string;
  count: number;
  highest_rating: number;
  backdrop_path: string | null;
}

export interface StreakData {
  current: number;
  longest: number;
  last_7_days: boolean[];
}

export interface RatingDistributionEntry {
  value: number;
  count: number;
}

export interface StatsResponse {
  period: StatsPeriod;
  overview: StatsOverview;
  time: StatsTime;
  top_genres: GenreEntry[];
  top_decades: DecadeEntry[];
  most_watched: MostWatchedData;
  calendar: CalendarEntry[];
  streak: StreakData;
  rating_distribution: RatingDistributionEntry[];
}
