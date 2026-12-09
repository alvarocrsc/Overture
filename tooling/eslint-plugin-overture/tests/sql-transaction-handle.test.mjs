import rule from '../rules/sql-transaction-handle.mjs';
import { ruleTester } from './rule-tester.mjs';

ruleTester.run('sql-transaction-handle', rule, {
  valid: [
    "withTransaction(async (tx) => { await execute('DELETE FROM film_credits WHERE film_id = ?', [id], tx); });",
    "withTransaction(async (tx) => { await executeMany('INSERT INTO genres (name) VALUES ?', [rows], tx); const [row] = await query('SELECT id FROM films WHERE tmdb_id = ?', [tmdbId], tx); });",
    "withTransaction(async function (conn) { await queryMany('SELECT id FROM genres WHERE id IN (?)', [ids], conn); });",
    "withTransaction(async (tx) => { await upsertFilms(films, tx); });",
    "await execute('UPDATE users SET name = ? WHERE id = ?', [name, id]);",
    'withTransaction(runImport);',
  ],
  invalid: [
    {
      code: "withTransaction(async (tx) => { await execute('DELETE FROM film_credits WHERE film_id = ?', [id]); });",
      errors: [{ messageId: 'missingHandle', data: { helper: 'execute', handle: 'tx' } }],
    },
    {
      code: "withTransaction(async (tx) => { await Promise.all(rows.map((row) => executeMany('INSERT INTO t (a) VALUES ?', [row], other))); });",
      errors: [{ messageId: 'missingHandle', data: { helper: 'executeMany', handle: 'tx' } }],
    },
    {
      code: "withTransaction(async () => { await query('SELECT 1', []); });",
      errors: [{ messageId: 'missingHandle', data: { helper: 'query', handle: 'tx' } }],
    },
  ],
});
