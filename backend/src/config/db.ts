import mysql from 'mysql2/promise';
import type { ResultSetHeader } from 'mysql2';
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
});

/**
 * A recursive type that mirrors mysql2's ExecuteValues, allowing the query
 * helper to accept parameterised SQL values without importing mysql2 internals.
 */
type SqlParam =
  | string
  | number
  | boolean
  | null
  | Buffer
  | Date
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

/**
 * Executes a parameterised SQL query against the connection pool.
 * @param sql - The SQL statement with `?` placeholders.
 * @param params - Optional array of values to bind.
 * @returns An array of rows typed as T.
 */
export async function query<T>(sql: string, params?: SqlParam[]): Promise<T[]> {
  const [rows] = await pool.execute<(T & mysql.RowDataPacket)[]>(sql, params);
  return rows;
}

/**
 * Executes a SELECT that contains an `IN (?)` clause where one of the
 * parameters is an array that must be expanded into a comma-separated list.
 *
 * mysql2's `pool.execute()` uses server-side prepared statements which do
 * NOT expand JavaScript arrays — passing `[1,2,3]` against `IN (?)` either
 * throws or silently matches nothing. `pool.query()` uses client-side
 * escaping which DOES expand arrays into `(1, 2, 3)`. Use this helper for
 * any query whose param list includes an array bound to an `IN (?)`
 * placeholder.
 */
export async function queryMany<T>(sql: string, params?: SqlParam[]): Promise<T[]> {
  const [rows] = await pool.query<(T & mysql.RowDataPacket)[]>(sql, params);
  return rows;
}

/**
 * Executes a write (INSERT / UPDATE / DELETE) statement and returns the
 * result header, which includes `insertId` and `affectedRows`.
 * @param sql - The SQL statement with `?` placeholders.
 * @param params - Optional array of values to bind.
 * @returns The ResultSetHeader for the executed statement.
 */
export async function execute(
  sql: string,
  params?: SqlParam[],
): Promise<ResultSetHeader> {
  const [result] = await pool.execute<ResultSetHeader>(sql, params);
  return result;
}

export default pool;
