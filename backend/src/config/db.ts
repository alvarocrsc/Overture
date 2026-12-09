import mysql from 'mysql2/promise';
import type { Connection, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { logError } from '../utils/log-error';
import { requireEnv } from './env';

const dbHost = requireEnv('DB_HOST');
const dbPort = Number(requireEnv('DB_PORT'));
const dbUser = requireEnv('DB_USER');
const dbName = requireEnv('DB_NAME');

// On macOS/Linux with MySQL 8.4+, caching_sha2_password over TCP requires
// SSL which mysql2 doesn't negotiate by default. Connecting via Unix socket
// bypasses the SSL requirement while keeping the same auth plugin.
const socketPath = process.env['DB_SOCKET'];

const pool = mysql.createPool({
  ...(socketPath
    ? { socketPath }
    : { host: dbHost, port: dbPort }),
  user: dbUser,
  password: process.env['DB_PASSWORD'] ?? '',
  database: dbName,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // mysql2 converts DATETIME and TIMESTAMP values with the process's timezone
  // unless told otherwise, and the MySQL session runs in UTC.
  timezone: 'Z',
});

export type Transaction = PoolConnection;

type SqlParam =
  | string
  | number
  | boolean
  | null
  | Buffer
  | SqlParam[]
  | { [key: string]: SqlParam };

// mysql2 binds JS numbers as DOUBLE, which MySQL 8.0.22+ rejects for LIMIT and
// OFFSET in prepared statements; an integer string is accepted.
// https://github.com/sidorares/node-mysql2/issues/1239
export function sqlInteger(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Expected a non-negative integer for LIMIT/OFFSET, got ${value}`);
  }
  return String(value);
}

export function assignIfSent<T extends SqlParam>(value: T | undefined): [boolean, T | null] {
  return [value !== undefined, value ?? null];
}

function connectionFor(tx: Transaction | undefined): Connection {
  return tx ?? pool;
}

export async function query<T>(sql: string, params?: SqlParam[], tx?: Transaction): Promise<T[]> {
  const [rows] = await connectionFor(tx).execute<(T & RowDataPacket)[]>(sql, params);
  return rows;
}

// Prepared statements (execute) never expand a JS array, so `IN (?)` needs the
// client-side escaping of query(), which turns [1, 2, 3] into (1, 2, 3).
export async function queryMany<T>(
  sql: string,
  params?: SqlParam[],
  tx?: Transaction,
): Promise<T[]> {
  const [rows] = await connectionFor(tx).query<(T & RowDataPacket)[]>(sql, params);
  return rows;
}

export async function execute(
  sql: string,
  params?: SqlParam[],
  tx?: Transaction,
): Promise<ResultSetHeader> {
  const [result] = await connectionFor(tx).execute<ResultSetHeader>(sql, params);
  return result;
}

// Client-side escaping again: `VALUES ?` with [[row1], [row2]] becomes a
// multi-row VALUES list, and `IN (?)` expands as in queryMany.
export async function executeMany(
  sql: string,
  params: SqlParam[],
  tx?: Transaction,
): Promise<ResultSetHeader> {
  const [result] = await connectionFor(tx).query<ResultSetHeader>(sql, params);
  return result;
}

export async function withTransaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
  const tx = await pool.getConnection();
  let result: T;
  try {
    await tx.beginTransaction();
    result = await work(tx);
    await tx.commit();
  } catch (err) {
    await rollBackOrDestroy(tx);
    throw err;
  }
  tx.release();
  return result;
}

async function rollBackOrDestroy(tx: Transaction): Promise<void> {
  try {
    await tx.rollback();
    tx.release();
  } catch (rollbackErr) {
    logError('Could not roll back a transaction; closing its connection', rollbackErr);
    tx.destroy();
  }
}

export default pool;
