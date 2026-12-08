import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import authRoutes from './routes/auth.routes';
import usersRoutes from './routes/users.routes';
import filmsRoutes from './routes/films.routes';
import seriesRoutes from './routes/series.routes';
import ratingsRoutes from './routes/ratings.routes';
import reviewsRoutes from './routes/reviews.routes';
import watchlistRoutes from './routes/watchlist.routes';
import listsRoutes from './routes/lists.routes';
import searchRoutes from './routes/search.routes';
import statsRoutes from './routes/stats.routes';
import importRoutes from './routes/import.routes';
import episodeRatingsRoutes from './routes/episode-ratings.routes';

import { errorHandler } from './middleware/error-handler';

const app = express();
app.disable('x-powered-by');

// ─── Core Middleware ────────────────────────────────────────────────────────

app.use(
  cors({
    origin: [
      'http://localhost:8081',
      'http://localhost:19006',
      /^exp:\/\/.*/,
    ],
    credentials: true,
  }),
);

app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ─── Routes ─────────────────────────────────────────────────────────────────

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/films', filmsRoutes);
app.use('/api/v1/series', seriesRoutes);
app.use('/api/v1/ratings', ratingsRoutes);
app.use('/api/v1/reviews', reviewsRoutes);
app.use('/api/v1/watchlist', watchlistRoutes);
app.use('/api/v1/lists', listsRoutes);
app.use('/api/v1/search', searchRoutes);
app.use('/api/v1/stats', statsRoutes);
app.use('/api/v1/import', importRoutes);
// Mounted last at the version root: its series-scoped paths are reached only
// after series.routes.ts declines them.
app.use('/api/v1', episodeRatingsRoutes);

// ─── Global Error Handler ────────────────────────────────────────────────────
// Must be registered last. Express 5 automatically forwards thrown errors from
// async route handlers to this handler.

app.use(errorHandler);

export default app;
